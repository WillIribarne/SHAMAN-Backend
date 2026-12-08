import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Usuario } from '../models/usuarioModel.js';
import { Equipo } from '../models/equipoModel.js';
import { Partido } from '../models/partidoModel.js';
import { TIPOS_USUARIO, ESTADOS_USUARIO, ESTADOS_EQUIPO, ESTADOS_PARTIDO } from '../config/constantes.js';

// Verifica el JWT del header "Authorization: Bearer <token>".
// Además de validar la firma, busca la cuenta en la base: si fue dada de baja después del login,
// el token deja de servir (antes seguía andando hasta que vencía, 24 h). El tipo que se usa para
// los permisos es el ACTUAL de la base, no el que quedó guardado en el token.
export const verificarToken = async (req, res, next) => {
  const [esquema, token] = (req.headers.authorization ?? '').split(' ');

  if (esquema !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    // 401 (no autenticado): el token no sirve. 403 queda para "autenticado pero sin permiso".
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }

  const usuario = await Usuario.findOne({ _id: payload.id, estado: ESTADOS_USUARIO.ACTIVO });
  if (!usuario) {
    return res.status(401).json({ error: 'La cuenta no existe o fue dada de baja' });
  }

  req.user = { id: usuario._id.toString(), tipo: usuario.tipo };
  next();
};

export const verificarAdmin = (req, res, next) => {
  if (req.user.tipo !== TIPOS_USUARIO.ADMIN) {
    res.status(403).json({ error: 'Acceso denegado: se requiere rol admin' });
  }else{
    next();
  }
};

// Solo los Jugadores crean partidos/equipos y se anotan a partidos (un Lugar o un Admin no juegan)
export const verificarJugador = (req, res, next) => {
  if (req.user.tipo !== TIPOS_USUARIO.JUGADOR) {
    res.status(403).json({ error: 'Acceso denegado: se requiere ser un Jugador' });
  } else {
    next();
  }
};

export const verificarPropioUsuarioOAdmin = (req, res, next) => {
  const esPropioUsuario = req.user.id === req.params.id;
  const esAdmin = req.user.tipo === TIPOS_USUARIO.ADMIN;

  if (esPropioUsuario || esAdmin) {
    next();
  } else {
    res.status(403).json({ error: 'Acceso denegado' });
  }
};

// Se valida el ID ANTES de consultar (antes un ID mal formado tiraba un CastError) y se
// distingue "no existe" (404) de "existe pero no sos el capitán" (403).
export const verificarCapitanOAdmin = async (req, res, next) => {
    const esAdmin = req.user.tipo === TIPOS_USUARIO.ADMIN;

    if (esAdmin) {
        return next(); // el service valida el ID y la existencia
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }

    const equipo = await Equipo.findOne({ _id: req.params.id, estado: ESTADOS_EQUIPO.ACTIVO });
    if (!equipo) {
        return res.status(404).json({ error: 'Equipo no encontrado' });
    }

    if (equipo.capitan.toString() === req.user.id) {
        next();
    } else {
        res.status(403).json({ error: 'Acceso denegado: no sos el capitán del equipo' });
    }
};

// verifica que el usuario sea de tipo lugar
export const verificarLugar = (req, res, next) => {
    if (req.user.tipo !== TIPOS_USUARIO.LUGAR) {
        res.status(403).json({ error: 'Acceso denegado: se requiere ser un Lugar' });
    } else {
        next();
    }
};

// verifica que sea el creador del partido o admin (mismo criterio que verificarCapitanOAdmin)
export const verificarCreadorOAdmin = async (req, res, next) => {
    const esAdmin = req.user.tipo === TIPOS_USUARIO.ADMIN;

    if (esAdmin) {
        return next(); // el service valida el ID y la existencia
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }

    const partido = await Partido.findOne({ _id: req.params.id, estado: { $ne: ESTADOS_PARTIDO.ELIMINADO } });
    if (!partido) {
        return res.status(404).json({ error: 'Partido no encontrado' });
    }

    if (partido.creador.toString() === req.user.id) {
        next();
    } else {
        res.status(403).json({ error: 'Acceso denegado: no sos el creador del partido' });
    }
};

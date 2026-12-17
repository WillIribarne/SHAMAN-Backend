import mongoose from 'mongoose';
import { Usuario, Jugador, Lugar } from '../models/usuarioModel.js';
import { TIPOS_USUARIO, ESTADOS_USUARIO } from '../config/constantes.js';
import { crearError } from '../utils/crearError.js';
import { obtenerTodos, obtenerPorId, eliminar } from '../utils/globalService.js';

// Tipos que se pueden crear desde el registro público. Un Admin NO puede autoregistrarse:
// si alguien manda "tipo": "admin", se rechaza igual que un tipo inexistente.
const MODELOS_REGISTRABLES = Object.freeze({
  [TIPOS_USUARIO.JUGADOR]: Jugador,
  [TIPOS_USUARIO.LUGAR]: Lugar,
});

export const registrarUsuario = async (datos = {}) => {
  // Se descartan los campos que maneja el sistema y no el usuario: nadie debería poder
  // registrarse ya "eliminado", ni con estadísticas/historial/equipos cargados a mano.
  const { tipo, estado, estadisticas, historial, equipos_conformados, ...camposPermitidos } = datos;

  const Modelo = MODELOS_REGISTRABLES[tipo];
  if (!Modelo) {
    const tiposValidos = Object.keys(MODELOS_REGISTRABLES).join(' o ');
    throw crearError(`Tipo de usuario inválido (debe ser ${tiposValidos})`, 400);
  }

  // create() valida contra el Schema y guarda. Si falla (validación, username/mail repetido)
  // lanza el error y lo resuelve el controller -- acá NO se atrapa, para no ocultarlo.
  return Modelo.create(camposPermitidos);
};

// Se puede iniciar sesión con el mail o con el username: el body trae uno de los dos.
export const loginUsuario = async ({ mail, username, password } = {}) => {
    const identificador = mail ?? username;
    if (!identificador || !password) throw crearError('Mail (o username) y contraseña son obligatorios', 400);

    // Ambos campos se guardan en minúsculas (lowercase en el Schema), así que se compara igual.
    // $or: busca un usuario cuyo mail O cuyo username coincida con lo que se mandó.
    // select('+password') porque el campo tiene select:false en el modelo.
    // Solo usuarios activos: una cuenta dada de baja (borrado lógico) no puede loguearse.
    const valor = String(identificador).toLowerCase().trim();
    const usuario = await Usuario.findOne({
        $or: [{ mail: valor }, { username: valor }],
        estado: ESTADOS_USUARIO.ACTIVO,
    }).select('+password');

    // Mismo mensaje para "no existe" y "contraseña incorrecta": así no se revela qué mails
    // están registrados. 401 = no autenticado.
    const passwordValida = usuario && await usuario.compararPassword(password);
    if (!passwordValida) throw crearError('Credenciales inválidas', 401);

    return usuario;
};

export const obtenerUsuarios = () => obtenerTodos(Usuario, { estado: ESTADOS_USUARIO.ACTIVO });

// Lugar es un discriminator: Lugar.find() ya trae solo los usuarios de tipo "lugar".
export const obtenerLugares = () => obtenerTodos(Lugar, { estado: ESTADOS_USUARIO.ACTIVO });

// "historial" es visible solo para el dueño del perfil (y para un admin). Si lo pide otro
// usuario, se devuelve el perfil sin ese campo. No se puede resolver en el Schema con
// select:false porque eso lo ocultaría también para el propio dueño.
export const obtenerUsuarioPorId = async (id, solicitante) => {
    const usuario = await obtenerPorId(Usuario, id, { estado: ESTADOS_USUARIO.ACTIVO });

    const puedeVerHistorial = solicitante?.id === id || solicitante?.tipo === TIPOS_USUARIO.ADMIN;
    if (puedeVerHistorial) return usuario;

    const { historial, ...perfilPublico } = usuario.toJSON(); // toJSON() ya saca la password
    return perfilPublico;
};

// No usa el modificar() genérico (findByIdAndUpdate) porque ese NO ejecuta el hook pre('save'):
// si se cambiaba la password, quedaba guardada en texto plano. Con findById + save() se hashea
// y además corren las validaciones del Schema.
export const modificarUsuario = async (id, datos = {}) => {
    if (!mongoose.isValidObjectId(id)) throw crearError('ID inválido', 400);

    // Igual que en el registro: tipo y estado no se cambian por acá (el estado se maneja con
    // DELETE), y estadísticas/historial/equipos los actualiza el sistema, no el usuario.
    const { tipo, estado, estadisticas, historial, equipos_conformados, _id, ...camposPermitidos } = datos;

    const usuario = await Usuario.findOne({ _id: id, estado: ESTADOS_USUARIO.ACTIVO });
    if (!usuario) throw crearError('Usuario no encontrado', 404);

    usuario.set(camposPermitidos);
    return usuario.save();
};

export const eliminarUsuario = (id) => eliminar(Usuario, id, ESTADOS_USUARIO.ACTIVO, ESTADOS_USUARIO.ELIMINADO);

// --- Validación de referencias (las usan los services de Equipo y Partido) ---
// Que un ID tenga formato de ObjectId no garantiza que exista ni que sea del tipo correcto:
// sin esto se podía armar un equipo con IDs inventados o un partido cuyo "lugar" fuera un Jugador.

// Lugar.findOne / Jugador.countDocuments ya filtran por tipo solos (son modelos discriminator).
export const verificarLugarActivo = async (lugarId) => {
    if (!mongoose.isValidObjectId(lugarId)) throw crearError('"lugar" debe ser un ID válido', 400);
    const lugar = await Lugar.findOne({ _id: lugarId, estado: ESTADOS_USUARIO.ACTIVO });
    if (!lugar) throw crearError('El lugar indicado no existe, no está activo o no es un Lugar', 400);
};

export const verificarJugadoresActivos = async (ids) => {
    if (!ids.every((id) => mongoose.isValidObjectId(id))) {
        throw crearError('Hay IDs de jugador inválidos', 400);
    }
    // Set descarta repetidos: si el tamaño cambia, vino el mismo jugador más de una vez
    if (new Set(ids.map(String)).size !== ids.length) {
        throw crearError('Hay jugadores repetidos', 400);
    }
    const cantidad = await Jugador.countDocuments({ _id: { $in: ids }, estado: ESTADOS_USUARIO.ACTIVO });
    if (cantidad !== ids.length) {
        throw crearError('Todos los jugadores deben existir, estar activos y ser de tipo Jugador', 400);
    }
};

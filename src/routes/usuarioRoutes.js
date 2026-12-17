import { Router } from 'express'; // trae solo Router de adentro de Express
import { registrarUsuario, loginUsuario, obtenerUsuarios, obtenerLugares, obtenerUsuarioPorId, modificarUsuario, eliminarUsuario } from '../controllers/usuarioController.js';
import { verificarToken, verificarAdmin, verificarPropioUsuarioOAdmin } from '../middlewares/authMiddleware.js';

const router = Router();

router.post('/registro', registrarUsuario);

router.post('/login', loginUsuario);

router.get('/', verificarToken, verificarAdmin, obtenerUsuarios);

// Listado de lugares (canchas). Es público, sin token: así un visitante puede ver en qué cancha
// es cada partido, y se usa también para elegir el lugar al crear uno. Los perfiles de los
// jugadores siguen pidiendo sesión (GET /:id).
// Va antes de '/:id' porque si no Express tomaría "lugares" como si fuera un ID.
router.get('/lugares', obtenerLugares);

router.get('/:id', verificarToken, obtenerUsuarioPorId);

router.put('/:id', verificarToken, verificarPropioUsuarioOAdmin, modificarUsuario);

router.delete('/:id', verificarToken, verificarAdmin, eliminarUsuario);

export default router;

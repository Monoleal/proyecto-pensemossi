import { Router } from 'express';
import * as ctrl from '../controllers/avisos.controller.js';
import { autenticar, soloAdmin } from '../middleware/autenticacion.js';

const router = Router();

// Único endpoint SIN sesión: la pantalla de login necesita mostrar los avisos activos.
router.get('/activos', ctrl.activos);

// Todo lo demás es solo para administración
router.use(autenticar, soloAdmin);
router.get('/', ctrl.listar);
router.post('/', ctrl.crear);
router.patch('/:id', ctrl.editar);
router.post('/:id/resolver', ctrl.resolver);

export default router;

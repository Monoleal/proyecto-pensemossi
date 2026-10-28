import { Router } from 'express';
import * as ctrl from '../controllers/tickets.controller.js';
import { autenticar, soloAdmin } from '../middleware/autenticacion.js';

const router = Router();

router.use(autenticar); // todas las rutas de tickets exigen usuario identificado

router.post('/', ctrl.crear);
router.get('/mios', ctrl.listarMios); // antes que '/:id' para que "mios" no se tome como id
router.get('/', soloAdmin, ctrl.listarTodos);
router.get('/:id', ctrl.detalle);
router.post('/:id/asignar', soloAdmin, ctrl.asignar);
router.patch('/:id/estado', soloAdmin, ctrl.cambiarEstado);
router.post('/:id/pasos', soloAdmin, ctrl.agregarPaso);

export default router;

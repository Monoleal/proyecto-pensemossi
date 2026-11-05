import express, { Router } from 'express';
import * as banco from '../controllers/banco.controller.js';
import * as ctrl from '../controllers/tickets.controller.js';
import { autenticar, soloAdmin } from '../middleware/autenticacion.js';

const router = Router();

// La imagen viaja como cuerpo binario (no JSON). Solo se aceptan estos tipos y hasta 5 MB.
const cuerpoImagen = express.raw({
  type: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
  limit: '5mb',
});

router.use(autenticar); // todas las rutas de tickets exigen usuario identificado

router.post('/', ctrl.crear);
router.get('/mios', ctrl.listarMios); // antes que '/:id' para que "mios" no se tome como id
router.get('/novedades', ctrl.listarNovedades); // idem
router.get('/', soloAdmin, ctrl.listarTodos);
router.get('/:id', ctrl.detalle);
router.post('/:id/visto', ctrl.marcarVisto); // quita el punto rojo del ticket
router.post('/:id/asignar', soloAdmin, ctrl.asignar);
router.patch('/:id/estado', soloAdmin, ctrl.cambiarEstado);
router.patch('/:id/urgencia', soloAdmin, ctrl.cambiarUrgencia); // cualquier administrador
router.post('/:id/banco', soloAdmin, banco.guardar); // guardar en el banco (y finalizar si finalizar=true)
router.post('/:id/pasos', soloAdmin, ctrl.agregarPaso);
router.post('/:id/comentarios', ctrl.agregarComentario); // solicitante dueño o administración
router.post('/:id/adjuntos', cuerpoImagen, ctrl.subirAdjunto);

export default router;

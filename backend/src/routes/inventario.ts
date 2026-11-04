import { Router } from 'express';
import * as ctrl from '../controllers/inventario.controller.js';
import { autenticar, soloAdmin } from '../middleware/autenticacion.js';

const router = Router();

// Todo el inventario es solo para administración (mismos usuarios que ya administran la plataforma)
router.use(autenticar, soloAdmin);

router.get('/esquema', ctrl.esquema); // las rutas fijas van antes que '/:recurso'
router.get('/opciones', ctrl.opciones);
router.get('/eventos', ctrl.eventos);
router.post('/:recurso/importar', ctrl.importar);
router.get('/:recurso', ctrl.listar);
router.post('/:recurso', ctrl.crear);
router.patch('/:recurso/:id', ctrl.editar);

export default router;

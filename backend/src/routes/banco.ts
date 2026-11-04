import { Router } from 'express';
import * as ctrl from '../controllers/banco.controller.js';
import { autenticar, soloAdmin } from '../middleware/autenticacion.js';

const router = Router();

// Todo el banco es solo para administración
router.use(autenticar, soloAdmin);

router.get('/', ctrl.listar); // ?q=texto&etiqueta=vpn
router.get('/etiquetas', ctrl.etiquetas); // antes que '/:id'
router.get('/ticket/:id', ctrl.porTicket);
router.patch('/:id', ctrl.editar); // corregir resumen/etiquetas o retirar (activo: false)

export default router;

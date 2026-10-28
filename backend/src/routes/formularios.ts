import { Router } from 'express';
import * as ctrl from '../controllers/formularios.controller.js';
import { autenticar } from '../middleware/autenticacion.js';

const router = Router();

router.use(autenticar);

router.get('/', ctrl.listar);
router.get('/:tipo/sugerencias', ctrl.sugerenciasDe);

export default router;

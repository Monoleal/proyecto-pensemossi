import { Router } from 'express';
import { env } from '../config/env.js';
import { autenticar, usuarioDe } from '../middleware/autenticacion.js';
import avisosRouter from './avisos.js';
import bancoRouter from './banco.js';
import devRouter from './dev.js';
import formulariosRouter from './formularios.js';
import healthRouter from './health.js';
import inventarioRouter from './inventario.js';
import ticketsRouter from './tickets.js';

const router = Router();

router.use('/health', healthRouter);
router.use('/tickets', ticketsRouter);
router.use('/formularios', formulariosRouter);
router.use('/banco', bancoRouter);
router.use('/avisos', avisosRouter);
router.use('/inventario', inventarioRouter);

// Quién soy (útil para que el frontend sepa nombre y rol)
router.get('/yo', autenticar, (req, res) => {
  res.json(usuarioDe(req));
});

// Solo en desarrollo: lista de usuarios para el selector de pruebas
if (env.authMode === 'dev') {
  router.use('/dev', devRouter);
}

export default router;

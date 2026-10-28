import { Router } from 'express';
import { autenticar, usuarioDe } from '../middleware/autenticacion.js';
import healthRouter from './health.js';
import tareasRouter from './tareas.js'; // práctica anterior; se eliminará con el nuevo frontend
import ticketsRouter from './tickets.js';

const router = Router();

router.use('/health', healthRouter);
router.use('/tareas', tareasRouter);
router.use('/tickets', ticketsRouter);

// Quién soy (útil para que el frontend sepa nombre y rol)
router.get('/yo', autenticar, (req, res) => {
  res.json(usuarioDe(req));
});

export default router;

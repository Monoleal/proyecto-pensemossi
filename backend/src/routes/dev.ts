import { Router } from 'express';
import { listarPerfiles } from '../services/perfiles.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Rutas SOLO de desarrollo. Se montan únicamente si AUTH_MODE=dev (ver routes/index.ts).
const router = Router();

router.get(
  '/usuarios',
  asyncHandler(async (_req, res) => {
    res.json(await listarPerfiles());
  })
);

export default router;

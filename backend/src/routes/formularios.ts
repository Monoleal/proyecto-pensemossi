import { Router } from 'express';
import { FORMULARIOS } from '../config/formularios.js';
import { autenticar } from '../middleware/autenticacion.js';

const router = Router();

router.use(autenticar);

// El frontend pide las definiciones y dibuja los formularios con ellas.
// (La función "titulo" no se puede enviar; el resto sí.)
router.get('/', (_req, res) => {
  res.json(
    FORMULARIOS.map(({ tipo, nombre, descripcion, campos }) => ({
      tipo,
      nombre,
      descripcion,
      campos: campos.map((c) => ({ ...c, obligatorio: c.obligatorio !== false })),
    }))
  );
});

export default router;

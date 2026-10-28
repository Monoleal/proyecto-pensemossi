import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errores.js';

export const noEncontrado: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
};

// Único lugar donde los errores se convierten en respuestas HTTP
export const manejadorErrores: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Datos inválidos',
      detalles: err.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
    });
    return;
  }
  // Errores del lector de cuerpos de Express (body-parser)
  const tipo = (err as { type?: string } | null)?.type;
  if (tipo === 'entity.too.large') {
    res.status(413).json({ error: 'El archivo supera el tamaño máximo (5 MB)' });
    return;
  }
  if (tipo === 'entity.parse.failed') {
    res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido' });
    return;
  }
  if (err instanceof AppError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(err); // errores inesperados: se registran, pero no se muestran al cliente
  res.status(500).json({ error: 'Error interno del servidor' });
};

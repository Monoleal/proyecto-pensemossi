import { FORMULARIOS } from '../config/formularios.js';
import { usuarioDe } from '../middleware/autenticacion.js';
import { tipoTicketSchema } from '../schemas/ticket.schema.js';
import * as sugerencias from '../services/sugerencias.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// El frontend pide las definiciones y dibuja los formularios con ellas.
// (La función "titulo" no se puede enviar; el resto sí.)
export const listar = asyncHandler(async (_req, res) => {
  res.json(
    FORMULARIOS.map(({ tipo, nombre, descripcion, campos }) => ({
      tipo,
      nombre,
      descripcion,
      campos: campos.map((c) => ({ ...c, obligatorio: c.obligatorio !== false })),
    }))
  );
});

// Valores usados antes por quien pregunta: { ods: ['1123542', ...], cw: [...] }
export const sugerenciasDe = asyncHandler(async (req, res) => {
  const { tipo } = tipoTicketSchema.parse(req.params);
  res.json(await sugerencias.obtenerSugerencias(usuarioDe(req), tipo));
});

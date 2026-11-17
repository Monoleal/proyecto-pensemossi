import { usuarioDe } from '../middleware/autenticacion.js';
import { crearAvisoSchema, editarAvisoSchema, idAvisoSchema } from '../schemas/aviso.schema.js';
import * as avisos from '../services/avisos.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// PÚBLICO (sin sesión): lo usa la pantalla de login. Nunca se guarda en caché para que un aviso nuevo o resuelto se vea al instante.
export const activos = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await avisos.listarActivos());
});

export const listar = asyncHandler(async (_req, res) => {
  res.json(await avisos.listarTodos());
});

export const crear = asyncHandler(async (req, res) => {
  const datos = crearAvisoSchema.parse(req.body);
  res.status(201).json(await avisos.crear(usuarioDe(req), datos));
});

export const editar = asyncHandler(async (req, res) => {
  const { id } = idAvisoSchema.parse(req.params);
  res.json(await avisos.editar(id, editarAvisoSchema.parse(req.body)));
});

export const resolver = asyncHandler(async (req, res) => {
  const { id } = idAvisoSchema.parse(req.params);
  res.json(await avisos.resolver(usuarioDe(req), id));
});

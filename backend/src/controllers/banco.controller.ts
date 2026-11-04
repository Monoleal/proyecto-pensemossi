import { usuarioDe } from '../middleware/autenticacion.js';
import {
  consultaBancoSchema,
  editarBancoSchema,
  guardarBancoSchema,
  idEntradaSchema,
  idTicketSchema,
} from '../schemas/ticket.schema.js';
import * as banco from '../services/banco.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listar = asyncHandler(async (req, res) => {
  const { q, etiqueta } = consultaBancoSchema.parse(req.query);
  res.json(await banco.listar(q, etiqueta));
});

export const etiquetas = asyncHandler(async (_req, res) => {
  res.json(await banco.listarEtiquetas());
});

export const porTicket = asyncHandler(async (req, res) => {
  const { id } = idTicketSchema.parse(req.params);
  res.json(await banco.obtenerPorTicket(id)); // null si todavía no está en el banco
});

export const editar = asyncHandler(async (req, res) => {
  const { id } = idEntradaSchema.parse(req.params);
  const cambios = editarBancoSchema.parse(req.body);
  res.json(await banco.editar(usuarioDe(req), id, cambios));
});

// POST /tickets/:id/banco → guardar (y opcionalmente finalizar)
export const guardar = asyncHandler(async (req, res) => {
  const { id } = idTicketSchema.parse(req.params);
  const { resumen, etiquetas, finalizar } = guardarBancoSchema.parse(req.body);
  await banco.guardar(usuarioDe(req), id, resumen, etiquetas, finalizar);
  res.status(201).json({ ok: true });
});

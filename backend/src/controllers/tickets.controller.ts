import { usuarioDe } from '../middleware/autenticacion.js';
import {
  cambiarEstadoSchema,
  crearTicketSchema,
  filtroListaSchema,
  idTicketSchema,
  nuevoPasoSchema,
} from '../schemas/ticket.schema.js';
import * as tickets from '../services/tickets.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const crear = asyncHandler(async (req, res) => {
  const { tipo, valores } = crearTicketSchema.parse(req.body);
  res.status(201).json(await tickets.crearTicket(usuarioDe(req), tipo, valores));
});

export const listarMios = asyncHandler(async (req, res) => {
  res.json(await tickets.listarMios(usuarioDe(req)));
});

export const listarTodos = asyncHandler(async (req, res) => {
  const { estado } = filtroListaSchema.parse(req.query);
  res.json(await tickets.listarTodos(estado));
});

export const detalle = asyncHandler(async (req, res) => {
  const { id } = idTicketSchema.parse(req.params);
  res.json(await tickets.obtenerDetalle(usuarioDe(req), id));
});

export const asignar = asyncHandler(async (req, res) => {
  const { id } = idTicketSchema.parse(req.params);
  res.json(await tickets.asignarme(usuarioDe(req), id));
});

export const cambiarEstado = asyncHandler(async (req, res) => {
  const { id } = idTicketSchema.parse(req.params);
  const { estado } = cambiarEstadoSchema.parse(req.body);
  res.json(await tickets.cambiarEstado(usuarioDe(req), id, estado));
});

export const agregarPaso = asyncHandler(async (req, res) => {
  const { id } = idTicketSchema.parse(req.params);
  const { detalle } = nuevoPasoSchema.parse(req.body);
  await tickets.agregarPaso(usuarioDe(req), id, detalle);
  res.status(201).json({ ok: true });
});

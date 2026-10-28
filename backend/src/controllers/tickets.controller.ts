import { usuarioDe } from '../middleware/autenticacion.js';
import {
  cambiarEstadoSchema,
  cambiarUrgenciaSchema,
  crearTicketSchema,
  filtroListaSchema,
  idTicketSchema,
  nuevoComentarioSchema,
  nuevoPasoSchema,
} from '../schemas/ticket.schema.js';
import * as adjuntos from '../services/adjuntos.service.js';
import * as tickets from '../services/tickets.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/errores.js';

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
  const usuario = usuarioDe(req);
  const detalle = await tickets.obtenerDetalle(usuario, id); // valida que pueda verlo
  res.json({ ...detalle, adjuntos: await adjuntos.listarAdjuntos(id) });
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

export const cambiarUrgencia = asyncHandler(async (req, res) => {
  const { id } = idTicketSchema.parse(req.params);
  const { urgencia } = cambiarUrgenciaSchema.parse(req.body);
  res.json(await tickets.cambiarUrgencia(usuarioDe(req), id, urgencia));
});

export const agregarPaso = asyncHandler(async (req, res) => {
  const { id } = idTicketSchema.parse(req.params);
  const { detalle } = nuevoPasoSchema.parse(req.body);
  await tickets.agregarPaso(usuarioDe(req), id, detalle);
  res.status(201).json({ ok: true });
});

// El nombre original viaja en una cabecera (codificado); lo decodificamos con cuidado
function nombreArchivo(cabecera: string | undefined): string {
  try {
    return decodeURIComponent(cabecera ?? '').trim().slice(0, 120) || 'imagen';
  } catch {
    return 'imagen';
  }
}

export const subirAdjunto = asyncHandler(async (req, res) => {
  const { id } = idTicketSchema.parse(req.params);
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new AppError(415, 'Envía una imagen PNG, JPG, WEBP o GIF');
  }
  const nombre = nombreArchivo(req.header('x-nombre-archivo'));
  res.status(201).json(await adjuntos.subirAdjunto(usuarioDe(req), id, req.body, nombre));
});

export const agregarComentario = asyncHandler(async (req, res) => {
  const { id } = idTicketSchema.parse(req.params);
  const { texto } = nuevoComentarioSchema.parse(req.body);
  await tickets.agregarComentario(usuarioDe(req), id, texto);
  res.status(201).json({ ok: true });
});

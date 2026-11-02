import { usuarioDe } from '../middleware/autenticacion.js';
import { aplicarCargaSchema, previaQuerySchema } from '../schemas/personal.schema.js';
import * as personal from '../services/personal.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/errores.js';
import { esXlsx } from '../utils/excelPersonal.js';

export const listar = asyncHandler(async (_req, res) => {
  res.json(await personal.listarEmpleados());
});

export const novedades = asyncHandler(async (req, res) => {
  res.json({ sin_leer: await personal.contarNovedades(usuarioDe(req)) });
});

export const cambios = asyncHandler(async (req, res) => {
  res.json(await personal.listarCambios(usuarioDe(req)));
});

export const marcarVistos = asyncHandler(async (req, res) => {
  await personal.marcarVistos(usuarioDe(req));
  res.json({ ok: true });
});

export const previa = asyncHandler(async (req, res) => {
  const { retirar } = previaQuerySchema.parse(req.query);
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new AppError(415, 'Envía un archivo Excel (.xlsx)');
  }
  if (!esXlsx(req.body)) {
    throw new AppError(415, 'El archivo no es un Excel (.xlsx) válido');
  }
  res.json(await personal.previaCarga(usuarioDe(req), req.body, retirar === '1'));
});

export const aplicar = asyncHandler(async (req, res) => {
  const { archivo, filas, retirar } = aplicarCargaSchema.parse(req.body);
  res.status(201).json(await personal.aplicarCarga(usuarioDe(req), archivo, filas, retirar));
});

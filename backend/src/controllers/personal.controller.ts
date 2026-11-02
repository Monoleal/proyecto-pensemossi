import { MIME_XLSX } from '../config/personal.js';
import { usuarioDe } from '../middleware/autenticacion.js';
import {
  agregarEmpleadoSchema,
  aplicarCargaSchema,
  editarEmpleadoSchema,
  estadoEmpleadoSchema,
  exportarQuerySchema,
  idEmpleadoSchema,
  previaQuerySchema,
} from '../schemas/personal.schema.js';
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

// ---------- Carga de Excel ----------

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

// ---------- Edición desde la plataforma ----------

export const agregar = asyncHandler(async (req, res) => {
  const datos = agregarEmpleadoSchema.parse(req.body);
  res.status(201).json(await personal.agregarEmpleado(usuarioDe(req), datos));
});

export const editar = asyncHandler(async (req, res) => {
  const { id } = idEmpleadoSchema.parse(req.params);
  const datos = editarEmpleadoSchema.parse(req.body);
  res.json(await personal.editarEmpleado(usuarioDe(req), id, datos));
});

export const retirar = asyncHandler(async (req, res) => {
  const { id } = idEmpleadoSchema.parse(req.params);
  const { version } = estadoEmpleadoSchema.parse(req.body);
  res.json(await personal.cambiarEstadoEmpleado(usuarioDe(req), id, version, false));
});

export const reactivar = asyncHandler(async (req, res) => {
  const { id } = idEmpleadoSchema.parse(req.params);
  const { version } = estadoEmpleadoSchema.parse(req.body);
  res.json(await personal.cambiarEstadoEmpleado(usuarioDe(req), id, version, true));
});

// ---------- Exportar ----------

export const exportar = asyncHandler(async (req, res) => {
  const { estado, q } = exportarQuerySchema.parse(req.query);
  const r = await personal.exportarExcel(usuarioDe(req), estado, q);
  res.setHeader('Content-Type', MIME_XLSX);
  res.setHeader('Content-Disposition', `attachment; filename="${r.nombre}"`);
  res.setHeader('Cache-Control', 'no-store'); // datos personales: que no queden en caché
  res.send(r.buffer);
});

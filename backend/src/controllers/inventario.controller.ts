import { RECURSOS, RECURSO_POR_ID } from '../config/inventario.js';
import { usuarioDe } from '../middleware/autenticacion.js';
import {
  ESQUEMAS_CREAR,
  ESQUEMAS_EDITAR,
  eventosQuerySchema,
  importarSchema,
  recursoIdParamSchema,
  recursoParamSchema,
} from '../schemas/inventario.schema.js';
import * as inv from '../services/inventario.service.js';
import * as imp from '../services/inventarioImport.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Las definiciones de columnas viajan al frontend: una sola fuente para formularios, tablas y Excel
export const esquema = asyncHandler(async (_req, res) => {
  res.json(RECURSOS);
});

export const opciones = asyncHandler(async (_req, res) => {
  res.json(await inv.opciones());
});

export const listar = asyncHandler(async (req, res) => {
  const { recurso } = recursoParamSchema.parse(req.params);
  res.json(await inv.listar(recurso));
});

export const crear = asyncHandler(async (req, res) => {
  const { recurso } = recursoParamSchema.parse(req.params);
  const valores = ESQUEMAS_CREAR[recurso].parse(req.body);
  res.status(201).json(await inv.crear(usuarioDe(req), recurso, valores as Record<string, unknown>));
});

export const editar = asyncHandler(async (req, res) => {
  const { recurso, id } = recursoIdParamSchema.parse(req.params);
  const cambios = ESQUEMAS_EDITAR[recurso].parse(req.body);
  res.json(await inv.editar(usuarioDe(req), recurso, id, cambios as Record<string, unknown>));
});

export const eventos = asyncHandler(async (req, res) => {
  const { ambito, limite } = eventosQuerySchema.parse(req.query);
  res.json(await inv.eventos(ambito, limite));
});

// aplicar=false → solo vista previa; aplicar=true → escribe
export const importar = asyncHandler(async (req, res) => {
  const { recurso: id } = recursoParamSchema.parse(req.params);
  const { archivo, aplicar, filas } = importarSchema.parse(req.body);
  const recurso = RECURSO_POR_ID[id];
  const { existentes, refs } = await imp.cargarContexto(recurso);
  const plan = imp.planificar(recurso, existentes, filas, refs);
  if (aplicar) {
    await imp.aplicar(usuarioDe(req), recurso, plan, archivo);
    res.json({ aplicado: true, ...imp.vistaPrevia(plan, 0) });
    return;
  }
  res.json({ aplicado: false, ...imp.vistaPrevia(plan) });
});

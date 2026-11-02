import type { Request, RequestHandler } from 'express';
import { env } from '../config/env.js';
import { usuarioIdSchema } from '../schemas/ticket.schema.js';
import { obtenerPerfil } from '../services/perfiles.service.js';
import type { PermisoApp } from '../types/personal.js';
import type { UsuarioActual } from '../types/ticket.js';
import { AppError } from '../utils/errores.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Identifica quién hace la petición y lo deja en req.usuario.
// Hoy: modo "dev" (cabecera x-usuario-id). Después lo reemplazamos por la
// verificación del token de Microsoft/Supabase SIN tocar controladores ni servicios.
export const autenticar: RequestHandler = asyncHandler(async (req, _res, next) => {
  if (env.authMode !== 'dev') {
    throw new AppError(501, 'La autenticación real aún no está implementada');
  }
  const cabecera = req.header('x-usuario-id');
  if (!cabecera) throw new AppError(401, 'Falta la cabecera x-usuario-id (modo de pruebas)');
  const id = usuarioIdSchema.parse(cabecera);
  req.usuario = await obtenerPerfil(id);
  next();
});

// Permite el paso solo a administración
export const soloAdmin: RequestHandler = (req, _res, next) => {
  if (req.usuario?.rol !== 'administracion') {
    return next(new AppError(403, 'Solo administración puede hacer esto'));
  }
  next();
};

// Permite el paso solo a quien tenga el permiso indicado (panel Personal)
export const exigirPermiso =
  (permiso: PermisoApp): RequestHandler =>
  (req, _res, next) => {
    if (!req.usuario?.permisos.includes(permiso)) {
      return next(new AppError(403, 'No tienes permiso para hacer esto'));
    }
    next();
  };

// Obtiene el usuario de la petición (lanza 401 si no se autenticó)
export function usuarioDe(req: Request): UsuarioActual {
  if (!req.usuario) throw new AppError(401, 'No autenticado');
  return req.usuario;
}

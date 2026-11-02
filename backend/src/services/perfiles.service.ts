import { db } from '../config/supabase.js';
import { AppError } from '../utils/errores.js';
import type { Perfil } from '../types/ticket.js';
import type { PermisoApp } from '../types/personal.js';

type PerfilBase = Omit<Perfil, 'permisos'>;

// Cualquier permiso del panel Personal incluye también "ver" (ver supabase 07_permisos.sql)
function conImplicitos(permisos: PermisoApp[]): PermisoApp[] {
  const todos = new Set(permisos);
  if (todos.size > 0) todos.add('personal_ver');
  return [...todos];
}

// Trae los permisos de varios perfiles de una vez: { idPerfil: [permisos] }
async function permisosDe(ids: string[]): Promise<Map<string, PermisoApp[]>> {
  const mapa = new Map<string, PermisoApp[]>();
  if (ids.length === 0) return mapa;

  const { data, error } = await db()
    .from('perfil_permisos')
    .select('perfil_id, permiso')
    .in('perfil_id', ids)
    .returns<{ perfil_id: string; permiso: PermisoApp }[]>();
  if (error) {
    // Si aún no se ejecutó database/07_permisos.sql la tabla no existe: no bloqueamos el inicio
    // de sesión (los tickets siguen funcionando), simplemente nadie tiene permisos de Personal.
    if (error.code === '42P01' || error.code === 'PGRST205') return mapa;
    throw new AppError(500, error.message);
  }
  for (const f of data) mapa.set(f.perfil_id, [...(mapa.get(f.perfil_id) ?? []), f.permiso]);
  return mapa;
}

export async function obtenerPerfil(id: string): Promise<Perfil> {
  const { data, error } = await db()
    .from('perfiles')
    .select('id, correo, nombre, rol')
    .eq('id', id)
    .maybeSingle<PerfilBase>();
  if (error) throw new AppError(500, error.message);
  if (!data) throw new AppError(401, 'El usuario no existe');
  const permisos = await permisosDe([id]);
  return { ...data, permisos: conImplicitos(permisos.get(id) ?? []) };
}

// Solo para el selector de usuarios de prueba (modo AUTH_MODE=dev)
export async function listarPerfiles(): Promise<Perfil[]> {
  const { data, error } = await db()
    .from('perfiles')
    .select('id, correo, nombre, rol')
    .order('correo')
    .returns<PerfilBase[]>();
  if (error) throw new AppError(500, error.message);
  const permisos = await permisosDe(data.map((p) => p.id));
  return data.map((p) => ({ ...p, permisos: conImplicitos(permisos.get(p.id) ?? []) }));
}

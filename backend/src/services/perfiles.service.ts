import { db } from '../config/supabase.js';
import { AppError } from '../utils/errores.js';
import type { Perfil } from '../types/ticket.js';

export async function obtenerPerfil(id: string): Promise<Perfil> {
  const { data, error } = await db()
    .from('perfiles')
    .select('id, correo, nombre, rol')
    .eq('id', id)
    .maybeSingle<Perfil>();
  if (error) throw new AppError(500, error.message);
  if (!data) throw new AppError(401, 'El usuario no existe');
  return data;
}

// Solo para el selector de usuarios de prueba (modo AUTH_MODE=dev)
export async function listarPerfiles(): Promise<Perfil[]> {
  const { data, error } = await db()
    .from('perfiles')
    .select('id, correo, nombre, rol')
    .order('correo')
    .returns<Perfil[]>();
  if (error) throw new AppError(500, error.message);
  return data;
}

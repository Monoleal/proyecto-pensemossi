import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../utils/errores.js';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;

// null si aún no hay llaves, para poder arrancar el servidor
export const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY && !SUPABASE_URL.includes('TU-PROYECTO')
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    : null;

// Devuelve el cliente o lanza un error claro (503) si falta la configuración.
export function db(): SupabaseClient {
  if (!supabase) throw new AppError(503, 'Supabase no está configurado');
  return supabase;
}

import { db } from '../config/supabase.js';
import type {
  CambioPersonal,
  Empleado,
  FilaPersonal,
  LecturaExcel,
  ResultadoCarga,
} from '../types/personal.js';
import type { UsuarioActual } from '../types/ticket.js';
import { AppError } from '../utils/errores.js';
import { leerExcelPersonal } from '../utils/excelPersonal.js';

const MAX_CAMBIOS_LISTADO = 100;

export async function listarEmpleados(): Promise<Empleado[]> {
  const { data, error } = await db()
    .from('empleados')
    .select('*')
    .order('nombre', { ascending: true })
    .returns<Empleado[]>();
  if (error) throw new AppError(500, error.message);
  return data;
}

// Llama a la función SQL (que hace todo o nada). Con aplicar=false solo simula.
async function ejecutarCarga(
  usuario: UsuarioActual,
  archivo: string,
  filas: FilaPersonal[],
  retirar: boolean,
  aplicar: boolean
): Promise<ResultadoCarga> {
  const { data, error } = await db().rpc('personal_cargar', {
    p_autor: usuario.id,
    p_archivo: archivo,
    p_filas: filas,
    p_retirar: retirar,
    p_aplicar: aplicar,
  });
  if (error) {
    // P0001 = error lanzado a propósito por la función (mensaje pensado para el usuario)
    throw new AppError(error.code === 'P0001' ? 422 : 500, error.message);
  }
  return data as ResultadoCarga;
}

export interface PreviaCarga extends LecturaExcel {
  resultado: ResultadoCarga | null; // null si el archivo no trae filas válidas
}

// Paso 1: lee el Excel y calcula qué cambiaría, sin guardar nada
export async function previaCarga(
  usuario: UsuarioActual,
  archivo: Buffer,
  retirar: boolean
): Promise<PreviaCarga> {
  const lectura = await leerExcelPersonal(archivo);
  const resultado =
    lectura.filas.length > 0
      ? await ejecutarCarga(usuario, 'previa', lectura.filas, retirar, false)
      : null;
  return { ...lectura, resultado };
}

// Paso 2: aplica la carga confirmada
export async function aplicarCarga(
  usuario: UsuarioActual,
  nombreArchivo: string,
  filas: FilaPersonal[],
  retirar: boolean
): Promise<ResultadoCarga> {
  return ejecutarCarga(usuario, nombreArchivo, filas, retirar, true);
}

// Fecha desde la cual el usuario ya "vio" los cambios. La primera vez que consulta se
// fija en este momento (no queremos que un observador nuevo vea todo el historial como novedad).
async function vistoHasta(usuario: UsuarioActual): Promise<string> {
  const { data, error } = await db()
    .from('personal_lecturas')
    .select('visto_hasta')
    .eq('perfil_id', usuario.id)
    .maybeSingle<{ visto_hasta: string }>();
  if (error) throw new AppError(500, error.message);
  if (data) return data.visto_hasta;

  const ahora = new Date().toISOString();
  const { error: errorAlta } = await db()
    .from('personal_lecturas')
    .upsert({ perfil_id: usuario.id, visto_hasta: ahora }, { onConflict: 'perfil_id', ignoreDuplicates: true });
  if (errorAlta) throw new AppError(500, errorAlta.message);
  return ahora;
}

// Cuántos cambios hay que el usuario no ha visto (sin contar los que hizo él mismo)
export async function contarNovedades(usuario: UsuarioActual): Promise<number> {
  const desde = await vistoHasta(usuario);
  const { count, error } = await db()
    .from('personal_cambios')
    .select('id', { count: 'exact', head: true })
    .gt('creado_en', desde)
    .neq('autor_id', usuario.id);
  if (error) throw new AppError(500, error.message);
  return count ?? 0;
}

export async function listarCambios(
  usuario: UsuarioActual
): Promise<{ visto_hasta: string; cambios: CambioPersonal[] }> {
  const visto = await vistoHasta(usuario);
  const { data, error } = await db()
    .from('personal_cambios')
    .select('*, autor:perfiles!autor_id(nombre, correo)')
    .order('creado_en', { ascending: false })
    .limit(MAX_CAMBIOS_LISTADO)
    .returns<CambioPersonal[]>();
  if (error) throw new AppError(500, error.message);
  return { visto_hasta: visto, cambios: data };
}

export async function marcarVistos(usuario: UsuarioActual): Promise<void> {
  const { error } = await db()
    .from('personal_lecturas')
    .upsert(
      { perfil_id: usuario.id, visto_hasta: new Date().toISOString() },
      { onConflict: 'perfil_id' }
    );
  if (error) throw new AppError(500, error.message);
}

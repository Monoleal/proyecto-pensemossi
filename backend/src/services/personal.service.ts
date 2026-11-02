import { db } from '../config/supabase.js';
import type { DatosEmpleado, DatosNuevoEmpleado } from '../schemas/personal.schema.js';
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
import { construirExcelPersonal } from '../utils/excelPersonalExport.js';
import { coincideTexto } from '../utils/texto.js';

const MAX_CAMBIOS_LISTADO = 100;

// Las funciones SQL lanzan errores "esperados" (código P0001) con una pista en "hint";
// aquí cada pista se convierte en el código HTTP que corresponde.
const HTTP_POR_PISTA: Record<string, number> = {
  conflicto: 409, // alguien más guardó antes (edición simultánea)
  duplicado: 409,
  retirado: 409,
  sin_cambios: 409,
  no_encontrado: 404,
  invalido: 422,
};

function errorDeBd(error: { code?: string; message: string; hint?: string | null }): AppError {
  if (error.code === 'P0001') return new AppError(HTTP_POR_PISTA[error.hint ?? ''] ?? 422, error.message);
  return new AppError(500, error.message);
}

export async function listarEmpleados(): Promise<Empleado[]> {
  const { data, error } = await db()
    .from('empleados')
    .select('*')
    .order('nombre', { ascending: true })
    .returns<Empleado[]>();
  if (error) throw new AppError(500, error.message);
  return data;
}

// ---------- Carga de Excel ----------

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
  if (error) throw errorDeBd(error);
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

// ---------- Edición desde la plataforma ----------

export async function agregarEmpleado(
  usuario: UsuarioActual,
  d: DatosNuevoEmpleado
): Promise<Empleado> {
  const { data, error } = await db().rpc('personal_agregar', {
    p_autor: usuario.id,
    p_nombre: d.nombre,
    p_ods: d.ods,
    p_contrato: d.contrato,
    p_fecha: d.fecha_ingreso,
    p_correo: d.correo,
  });
  if (error) throw errorDeBd(error);
  return data as Empleado;
}

// El correo no se envía: no es editable. "version" protege contra ediciones simultáneas.
export async function editarEmpleado(
  usuario: UsuarioActual,
  id: number,
  d: DatosEmpleado
): Promise<Empleado> {
  const { data, error } = await db().rpc('personal_editar', {
    p_autor: usuario.id,
    p_id: id,
    p_version: d.version,
    p_nombre: d.nombre,
    p_ods: d.ods,
    p_contrato: d.contrato,
    p_fecha: d.fecha_ingreso,
  });
  if (error) throw errorDeBd(error);
  return data as Empleado;
}

export async function cambiarEstadoEmpleado(
  usuario: UsuarioActual,
  id: number,
  version: string,
  activo: boolean
): Promise<Empleado> {
  const { data, error } = await db().rpc('personal_cambiar_estado', {
    p_autor: usuario.id,
    p_id: id,
    p_version: version,
    p_activo: activo,
  });
  if (error) throw errorDeBd(error);
  return data as Empleado;
}

// ---------- Exportar a Excel ----------

export type FiltroEstado = 'activos' | 'retirados' | 'todos';

// Exporta con el mismo filtro de estado y búsqueda que ve el usuario en pantalla
// y deja constancia de quién exportó, cuándo y cuántas filas.
export async function exportarExcel(
  usuario: UsuarioActual,
  estado: FiltroEstado,
  consulta: string
): Promise<{ buffer: Buffer; filas: number; nombre: string }> {
  const todos = await listarEmpleados();
  const elegidos = todos.filter(
    (e) =>
      (estado === 'todos' || (estado === 'activos' ? e.activo : !e.activo)) &&
      coincideTexto(
        [e.nombre, e.ods, e.contrato, e.correo, e.fecha_ingreso].filter(Boolean).join(' | '),
        consulta
      )
  );

  const buffer = await construirExcelPersonal(elegidos);

  // Si no se puede dejar constancia, no se entrega el archivo
  const { error } = await db().from('personal_exportaciones').insert({
    perfil_id: usuario.id,
    estado,
    consulta: consulta || null,
    filas: elegidos.length,
  });
  if (error) throw new AppError(500, error.message);

  const dia = new Date().toISOString().slice(0, 10);
  return { buffer, filas: elegidos.length, nombre: `personal-${dia}.xlsx` };
}

// ---------- Novedades (punto rojo y panel lateral) ----------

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

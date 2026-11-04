import { db } from '../config/supabase.js';
import { RECURSO_POR_ID, type Ambito, type RecursoId } from '../config/inventario.js';
import type { UsuarioActual } from '../types/ticket.js';
import { AppError } from '../utils/errores.js';

// Datos de quien está relacionado con cada fila (se piden juntos para no hacer una consulta por fila)
const REL_USUARIO = 'usuario:inv_usuarios!usuario_id(id, codigo, nombre, correo, fecha_retiro, activo)';
const REL_LICENCIA = 'licencia:inv_licencias_catalogo!licencia_id(id, codigo, nombre, tipo, valor_mensual)';
export const SELECCION: Record<RecursoId, string> = {
  equipos: `*, ${REL_USUARIO}`,
  licencias: `*, ${REL_USUARIO}, ${REL_LICENCIA}`,
  usuarios: '*',
  catalogo: '*',
};

type Fila = Record<string, unknown>;
interface ErrorBd {
  code?: string;
  message: string;
}

// Los errores de la base de datos se traducen a mensajes que se entienden
export function lanzar(error: ErrorBd): never {
  const m = error.message;
  if (error.code === '23505') {
    if (m.includes('inv_usuarios_correo_idx')) throw new AppError(409, 'Ya existe un usuario con ese correo');
    if (m.includes('inv_equipos_un_vigente_idx'))
      throw new AppError(409, 'Ese serial ya tiene un equipo vigente: registra primero el retiro, cambio o devolución del anterior');
    if (m.includes('inv_equipos_serial_instalacion_idx')) throw new AppError(409, 'Ya existe ese serial con esa fecha de instalación');
    if (m.includes('codigo')) throw new AppError(409, 'Ya existe un registro con ese código');
    if (m.includes('nombre')) throw new AppError(409, 'Ya existe una licencia con ese nombre');
    throw new AppError(409, 'Ya existe un registro igual');
  }
  if (error.code === '23503') throw new AppError(400, 'El usuario o la licencia seleccionados no existen');
  if (error.code === '23514') throw new AppError(400, 'Las fechas no son coherentes: la fecha final no puede ser anterior a la inicial');
  throw new AppError(500, m);
}

// Supabase entrega máximo 1000 filas por consulta: se piden por páginas hasta traerlo todo
export async function traerTodo<T>(
  pedir: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: ErrorBd | null }>
): Promise<T[]> {
  const PAGINA = 1000;
  const todo: T[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await pedir(desde, desde + PAGINA - 1);
    if (error) lanzar(error);
    todo.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGINA) return todo;
  }
}

export async function listar(recurso: RecursoId): Promise<Fila[]> {
  const r = RECURSO_POR_ID[recurso];
  return traerTodo<Fila>((a, b) =>
    db().from(r.tabla).select(SELECCION[recurso]).order('id').range(a, b).returns<Fila[]>()
  );
}

// Listas para los desplegables de los formularios (solo lo que está activo)
export async function opciones() {
  const [usuarios, licencias] = await Promise.all([
    traerTodo<Fila>((a, b) =>
      db().from('inv_usuarios').select('id, codigo, nombre, activo, fecha_retiro').eq('activo', true).order('codigo').range(a, b).returns<Fila[]>()
    ),
    traerTodo<Fila>((a, b) =>
      db().from('inv_licencias_catalogo').select('id, codigo, nombre, tipo, valor_mensual').eq('activo', true).order('nombre').range(a, b).returns<Fila[]>()
    ),
  ]);
  return { usuarios, licencias };
}

export async function crear(usuario: UsuarioActual, recurso: RecursoId, valores: Fila): Promise<Fila> {
  const r = RECURSO_POR_ID[recurso];
  const fila: Fila = { ...valores, editado_por: usuario.id };
  if (fila.codigo === null || fila.codigo === undefined) delete fila.codigo; // lo genera la base de datos
  const { data, error } = await db().from(r.tabla).insert(fila).select(SELECCION[recurso]).single<Fila>();
  if (error) lanzar(error);
  return data as Fila;
}

export async function editar(usuario: UsuarioActual, recurso: RecursoId, id: number, cambios: Fila): Promise<Fila> {
  const r = RECURSO_POR_ID[recurso];
  // carga_id=null: una edición hecha a mano siempre queda en el historial
  const { data, error } = await db()
    .from(r.tabla)
    .update({ ...cambios, editado_por: usuario.id, carga_id: null })
    .eq('id', id)
    .select(SELECCION[recurso])
    .maybeSingle<Fila>();
  if (error) lanzar(error);
  if (!data) throw new AppError(404, 'Registro no encontrado');
  return data;
}

// Historial reciente (panel lateral)
export async function eventos(ambito: Ambito | undefined, limite: number): Promise<Fila[]> {
  let consulta = db()
    .from('inv_eventos')
    .select('*, autor:perfiles!autor_id(nombre, correo)')
    .order('creado_en', { ascending: false })
    .order('id', { ascending: false })
    .limit(limite);
  if (ambito) consulta = consulta.eq('ambito', ambito);
  const { data, error } = await consulta.returns<Fila[]>();
  if (error) lanzar(error);
  return data ?? [];
}

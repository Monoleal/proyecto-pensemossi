import { db } from '../config/supabase.js';
import type { SeveridadAviso } from '../schemas/aviso.schema.js';
import type { PersonaResumen, UsuarioActual } from '../types/ticket.js';
import { AppError } from '../utils/errores.js';

// Lo que ve cualquiera (incluso sin sesión): sin nombres de personas ni datos internos.
export interface AvisoPublico {
  id: number;
  titulo: string;
  mensaje: string;
  severidad: SeveridadAviso;
  servicio: string | null;
  creado_en: string;
  actualizado_en: string;
}

export type EstadoAviso = 'activo' | 'vencido' | 'resuelto';

// Lo que ve administración
export interface AvisoAdmin extends AvisoPublico {
  vence_en: string | null;
  resuelto_en: string | null;
  estado: EstadoAviso;
  creador: PersonaResumen | null;
  resolutor: PersonaResumen | null;
}

const CAMPOS_PUBLICOS = 'id, titulo, mensaje, severidad, servicio, creado_en, actualizado_en';
const CAMPOS_ADMIN = `${CAMPOS_PUBLICOS}, vence_en, resuelto_en, creador:perfiles!creado_por(nombre, correo), resolutor:perfiles!resuelto_por(nombre, correo)`;

const PESO: Record<SeveridadAviso, number> = { falla: 0, advertencia: 1, info: 2 };

// Funciones puras (fáciles de probar) ------------------------------------------------

export function estadoDe(a: { resuelto_en: string | null; vence_en: string | null }, ahora = new Date()): EstadoAviso {
  if (a.resuelto_en) return 'resuelto';
  if (a.vence_en && new Date(a.vence_en).getTime() <= ahora.getTime()) return 'vencido';
  return 'activo';
}

// Más grave primero; a igual gravedad, el más reciente primero
export function ordenarAvisos<T extends { severidad: SeveridadAviso; creado_en: string }>(lista: T[]): T[] {
  return [...lista].sort(
    (a, b) => PESO[a.severidad] - PESO[b.severidad] || new Date(b.creado_en).getTime() - new Date(a.creado_en).getTime()
  );
}

// Servicio ----------------------------------------------------------------------------

// Avisos vigentes ahora. Es lo único que se publica sin sesión.
export async function listarActivos(): Promise<AvisoPublico[]> {
  const { data, error } = await db()
    .from('avisos')
    .select(CAMPOS_PUBLICOS)
    .is('resuelto_en', null)
    .or(`vence_en.is.null,vence_en.gt.${new Date().toISOString()}`)
    .returns<AvisoPublico[]>();
  if (error) throw new AppError(500, error.message);
  return ordenarAvisos(data);
}

// Activos primero, luego el historial reciente (máx. 100 en total)
export async function listarTodos(): Promise<AvisoAdmin[]> {
  const { data, error } = await db()
    .from('avisos')
    .select(CAMPOS_ADMIN)
    .order('creado_en', { ascending: false })
    .limit(100)
    .returns<Omit<AvisoAdmin, 'estado'>[]>();
  if (error) throw new AppError(500, error.message);
  const ahora = new Date();
  const todos = data.map((a) => ({ ...a, estado: estadoDe(a, ahora) }));
  return [...ordenarAvisos(todos.filter((a) => a.estado === 'activo')), ...todos.filter((a) => a.estado !== 'activo')];
}

async function obtener(id: number): Promise<AvisoAdmin> {
  const { data, error } = await db().from('avisos').select(CAMPOS_ADMIN).eq('id', id).maybeSingle<Omit<AvisoAdmin, 'estado'>>();
  if (error) throw new AppError(500, error.message);
  if (!data) throw new AppError(404, 'El aviso no existe');
  return { ...data, estado: estadoDe(data) };
}

export async function crear(
  usuario: UsuarioActual,
  datos: { titulo: string; mensaje: string; severidad: SeveridadAviso; servicio: string | null; vence_en: string | null }
): Promise<AvisoAdmin> {
  const { data, error } = await db()
    .from('avisos')
    .insert({ ...datos, creado_por: usuario.id })
    .select('id')
    .single<{ id: number }>();
  if (error) throw new AppError(500, error.message);
  return obtener(data.id);
}

export async function editar(
  id: number,
  cambios: Partial<{ titulo: string; mensaje: string; severidad: SeveridadAviso; servicio: string | null; vence_en: string | null }>
): Promise<AvisoAdmin> {
  const actual = await obtener(id);
  if (actual.estado === 'resuelto') throw new AppError(409, 'El aviso ya fue resuelto y no se puede editar');
  const { error } = await db().from('avisos').update(cambios).eq('id', id);
  if (error) throw new AppError(500, error.message);
  return obtener(id);
}

// "Resolver" retira el aviso de las pantallas y lo deja en el historial
export async function resolver(usuario: UsuarioActual, id: number): Promise<AvisoAdmin> {
  const actual = await obtener(id);
  if (actual.estado === 'resuelto') throw new AppError(409, 'El aviso ya estaba resuelto');
  const { error } = await db()
    .from('avisos')
    .update({ resuelto_en: new Date().toISOString(), resuelto_por: usuario.id })
    .eq('id', id)
    .is('resuelto_en', null); // si otro administrador lo resolvió a la vez, no se pisa
  if (error) throw new AppError(500, error.message);
  return obtener(id);
}

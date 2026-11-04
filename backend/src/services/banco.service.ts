import { db } from '../config/supabase.js';
import { normalizarEtiqueta } from '../schemas/ticket.schema.js';
import type { PersonaResumen, UsuarioActual } from '../types/ticket.js';
import { AppError } from '../utils/errores.js';

export interface EntradaBanco {
  id: number;
  ticket_id: number;
  resumen: string;
  activo: boolean;
  creado_por: string;
  creado_en: string;
  actualizado_en: string;
  ticket: { id: number; tipo: string; titulo: string; finalizado_en: string | null } | null;
  creador: PersonaResumen | null;
  etiquetas: string[]; // sin "#"
}

const CAMPOS_ENTRADA =
  '*, ticket:tickets!ticket_id(id, tipo, titulo, finalizado_en), creador:perfiles!creado_por(nombre, correo), etiquetas:banco_entrada_etiquetas(etiqueta:banco_etiquetas(nombre))';

interface FilaCruda extends Omit<EntradaBanco, 'etiquetas'> {
  etiquetas: { etiqueta: { nombre: string } | null }[];
}

// Aplana "etiquetas: [{ etiqueta: { nombre } }]" a una lista de nombres, ordenada
function aplanar(fila: FilaCruda): EntradaBanco {
  const etiquetas = fila.etiquetas
    .map((e) => e.etiqueta?.nombre)
    .filter((n): n is string => Boolean(n))
    .sort();
  return { ...fila, etiquetas };
}

// Función pura (fácil de probar): filtra por texto y/o etiqueta, sin importar tildes ni mayúsculas
export function filtrarEntradas(
  entradas: EntradaBanco[],
  q?: string,
  etiqueta?: string
): EntradaBanco[] {
  const sinTildes = (t: string) =>
    t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const texto = q ? sinTildes(q.replace(/^#/, '')) : '';
  const tag = etiqueta ? normalizarEtiqueta(etiqueta) : '';
  return entradas.filter((e) => {
    if (tag && !e.etiquetas.includes(tag)) return false;
    if (!texto) return true;
    const paja = sinTildes(
      [e.resumen, e.ticket?.titulo ?? '', `TCK-${String(e.ticket_id).padStart(4, '0')}`, ...e.etiquetas].join(' ')
    );
    return paja.includes(texto);
  });
}

// Los avisos de la función SQL (raise exception) llegan con código P0001: son errores "esperados"
function lanzar(error: { code?: string; message: string }): never {
  if (error.code === 'P0001') throw new AppError(409, error.message);
  throw new AppError(500, error.message);
}

// Guarda el ticket en el banco. Con finalizar=true, ADEMÁS lo finaliza, todo en una
// sola operación en la base de datos: o se hace todo o no se hace nada.
export async function guardar(
  usuario: UsuarioActual,
  ticketId: number,
  resumen: string,
  etiquetas: string[],
  finalizar: boolean
): Promise<number> {
  const { data, error } = await db().rpc('banco_guardar', {
    p_ticket_id: ticketId,
    p_autor_id: usuario.id,
    p_resumen: resumen,
    p_etiquetas: etiquetas,
    p_finalizar: finalizar,
  });
  if (error) lanzar(error);
  return data as number;
}

export async function listar(q?: string, etiqueta?: string): Promise<EntradaBanco[]> {
  const { data, error } = await db()
    .from('banco_entradas')
    .select(CAMPOS_ENTRADA)
    .eq('activo', true)
    .order('creado_en', { ascending: false })
    .limit(500)
    .returns<FilaCruda[]>();
  if (error) throw new AppError(500, error.message);
  return filtrarEntradas(data.map(aplanar), q, etiqueta);
}

// Etiquetas en uso (solo de entradas activas) con cuántas entradas las usan
export async function listarEtiquetas(): Promise<{ nombre: string; usos: number }[]> {
  const entradas = await listar();
  const conteo = new Map<string, number>();
  for (const e of entradas) for (const t of e.etiquetas) conteo.set(t, (conteo.get(t) ?? 0) + 1);
  return [...conteo.entries()]
    .map(([nombre, usos]) => ({ nombre, usos }))
    .sort((a, b) => b.usos - a.usos || a.nombre.localeCompare(b.nombre));
}

// La entrada de un ticket (activa o retirada) o null si nunca se guardó
export async function obtenerPorTicket(ticketId: number): Promise<EntradaBanco | null> {
  const { data, error } = await db()
    .from('banco_entradas')
    .select(CAMPOS_ENTRADA)
    .eq('ticket_id', ticketId)
    .maybeSingle<FilaCruda>();
  if (error) throw new AppError(500, error.message);
  return data ? aplanar(data) : null;
}

export async function editar(
  usuario: UsuarioActual,
  id: number,
  cambios: { resumen?: string; etiquetas?: string[]; activo?: boolean }
): Promise<EntradaBanco> {
  const { data: actual, error: e0 } = await db()
    .from('banco_entradas')
    .select('id, ticket_id')
    .eq('id', id)
    .maybeSingle<{ id: number; ticket_id: number }>();
  if (e0) throw new AppError(500, e0.message);
  if (!actual) throw new AppError(404, 'Entrada no encontrada');

  const campos: Record<string, unknown> = { editado_por: usuario.id };
  if (cambios.resumen !== undefined) campos.resumen = cambios.resumen;
  if (cambios.activo !== undefined) campos.activo = cambios.activo;
  const { error: e1 } = await db().from('banco_entradas').update(campos).eq('id', id);
  if (e1) throw new AppError(500, e1.message);

  if (cambios.etiquetas) {
    // Se crean las etiquetas que falten y se reemplaza la relación
    const { error: e2 } = await db()
      .from('banco_etiquetas')
      .upsert(cambios.etiquetas.map((nombre) => ({ nombre })), { onConflict: 'nombre', ignoreDuplicates: true });
    if (e2) throw new AppError(500, e2.message);
    const { data: filas, error: e3 } = await db()
      .from('banco_etiquetas')
      .select('id')
      .in('nombre', cambios.etiquetas)
      .returns<{ id: number }[]>();
    if (e3) throw new AppError(500, e3.message);
    const { error: e4 } = await db().from('banco_entrada_etiquetas').delete().eq('entrada_id', id);
    if (e4) throw new AppError(500, e4.message);
    const { error: e5 } = await db()
      .from('banco_entrada_etiquetas')
      .insert(filas.map((f) => ({ entrada_id: id, etiqueta_id: f.id })));
    if (e5) throw new AppError(500, e5.message);
  }

  const entrada = await obtenerPorTicket(actual.ticket_id);
  if (!entrada) throw new AppError(404, 'Entrada no encontrada');
  return entrada;
}

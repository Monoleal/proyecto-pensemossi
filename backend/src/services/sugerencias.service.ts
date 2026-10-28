import { FORMULARIOS } from '../config/formularios.js';
import { db } from '../config/supabase.js';
import type { TipoTicket, UsuarioActual } from '../types/ticket.js';
import { AppError } from '../utils/errores.js';

const TICKETS_A_REVISAR = 200; // los más recientes de esa persona
const MAX_SUGERENCIAS_POR_CAMPO = 20;

// Función pura (fácil de probar): de una lista de "datos" (del más reciente al más antiguo)
// saca, por cada campo, sus valores distintos manteniendo el orden: lo último usado, primero.
export function extraerSugerencias(
  filas: { datos: Record<string, unknown> }[],
  claves: string[],
  maximo = MAX_SUGERENCIAS_POR_CAMPO
): Record<string, string[]> {
  const resultado: Record<string, string[]> = Object.fromEntries(claves.map((c) => [c, []]));
  const vistos: Record<string, Set<string>> = Object.fromEntries(claves.map((c) => [c, new Set()]));

  for (const { datos } of filas) {
    for (const clave of claves) {
      const crudo = datos?.[clave];
      if (typeof crudo !== 'string') continue;
      const valor = crudo.trim();
      const llave = valor.toLowerCase(); // "abc" y "ABC" cuentan como el mismo valor
      if (!valor || vistos[clave].has(llave) || resultado[clave].length >= maximo) continue;
      vistos[clave].add(llave);
      resultado[clave].push(valor);
    }
  }
  return resultado;
}

// Valores que ESTA persona ya usó en los campos marcados con "sugerencias" del formulario.
// No hace falta una tabla nueva: salen de los tickets que ya existen.
export async function obtenerSugerencias(
  usuario: UsuarioActual,
  tipo: TipoTicket
): Promise<Record<string, string[]>> {
  const formulario = FORMULARIOS.find((f) => f.tipo === tipo);
  if (!formulario) throw new AppError(400, `Tipo de ticket desconocido: ${tipo}`);

  // Solo campos que se guardan en "datos" y que piden sugerencias
  const claves = formulario.campos
    .filter((c) => c.sugerencias && (c.destino ?? 'datos') === 'datos')
    .map((c) => c.clave);
  if (claves.length === 0) return {};

  const { data, error } = await db()
    .from('tickets')
    .select('datos')
    .eq('solicitante_id', usuario.id) // solo los tickets de quien pregunta
    .eq('tipo', tipo)
    .order('creado_en', { ascending: false })
    .limit(TICKETS_A_REVISAR)
    .returns<{ datos: Record<string, unknown> }[]>();
  if (error) throw new AppError(500, error.message);

  return extraerSugerencias(data, claves);
}

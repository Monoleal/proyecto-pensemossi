import { db } from '../config/supabase.js';
import type { TipoEvento, UsuarioActual } from '../types/ticket.js';
import { AppError } from '../utils/errores.js';

// Una fila por ticket con novedades para esta persona (ver database/09_novedades_tickets.sql)
export interface Novedad {
  ticket_id: number;
  cantidad: number;
  como_solicitante: boolean; // el ticket es suyo → cuenta para "Mis tickets"
  como_responsable: boolean; // lo atiende → cuenta para el "Panel"
  ultimo_tipo: TipoEvento;
  ultimo_detalle: string | null;
  ultimo_autor: string | null;
  ultimo_en: string;
}

// Novedades de la persona: eventos de OTROS, más nuevos que su última visita a cada ticket
export async function obtenerNovedades(usuario: UsuarioActual): Promise<Novedad[]> {
  const { data, error } = await db().rpc('novedades_usuario', { p_usuario: usuario.id });
  if (error) throw new AppError(500, error.message);
  return (data ?? []) as Novedad[];
}

// Marca un ticket como visto hasta "hasta" (por defecto, ahora). La fecha nunca retrocede
// ni se adelanta al futuro: así no se pueden "esconder" eventos que aún no ocurren.
export async function marcarVisto(usuarioId: string, ticketId: number, hasta?: string): Promise<void> {
  const ahora = Date.now();
  // Las fechas de la base traen microsegundos y Date solo guarda milisegundos: al redondear hacia abajo la visita
  // quedaría un instante ANTES del último evento y este seguiría contando como novedad. Se sube 1 ms para cubrirlo.
  const pedido = hasta ? Date.parse(hasta) + 1 : ahora;
  const fecha = new Date(Number.isNaN(pedido) ? ahora : Math.min(pedido, ahora));
  const { error } = await db().rpc('marcar_visto', {
    p_usuario: usuarioId,
    p_ticket: ticketId,
    p_hasta: fecha.toISOString(),
  });
  if (error) throw new AppError(500, error.message);
}

// Hasta cuándo había visto la persona este ticket ANTES de abrirlo ahora (null si nunca).
// Sirve para resaltar como "Nuevo" lo que pasó desde entonces.
export async function lecturaPrevia(usuarioId: string, ticketId: number): Promise<string | null> {
  const { data, error } = await db()
    .from('ticket_lecturas')
    .select('visto_hasta')
    .eq('usuario_id', usuarioId)
    .eq('ticket_id', ticketId)
    .maybeSingle<{ visto_hasta: string }>();
  if (error) throw new AppError(500, error.message);
  return data?.visto_hasta ?? null;
}

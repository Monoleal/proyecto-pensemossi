import { db } from '../config/supabase.js';
import { AppError } from '../utils/errores.js';
import { lecturaPrevia, marcarVisto } from './novedades.service.js';
import { procesarFormulario } from '../schemas/formulario.schema.js';
import type {
  EstadoTicket,
  Ticket,
  TicketEvento,
  TipoEvento,
  TipoTicket,
  Urgencia,
  UsuarioActual,
} from '../types/ticket.js';

// Trae el ticket junto con el nombre de quien lo pidió y de quien lo atiende.
// "perfiles!solicitante_id" indica por cuál relación unir (hay dos hacia perfiles).
const CAMPOS_TICKET =
  '*, solicitante:perfiles!solicitante_id(nombre, correo), asignado:perfiles!asignado_a(nombre, correo)';

// Cambios de estado permitidos: estado actual -> siguiente
const TRANSICIONES: Partial<Record<EstadoTicket, EstadoTicket>> = {
  asignado: 'en_proceso',
  en_proceso: 'finalizado',
};

const ETIQUETA_URGENCIA: Record<Urgencia, string> = { baja: 'Baja', media: 'Media', alta: 'Alta' };

function nombreDe(u: UsuarioActual): string {
  return u.nombre ?? u.correo;
}

export async function registrarEvento(
  ticketId: number,
  autorId: string,
  tipo: TipoEvento,
  detalle: string
): Promise<void> {
  const { error } = await db()
    .from('ticket_eventos')
    .insert({ ticket_id: ticketId, autor_id: autorId, tipo, detalle });
  if (error) throw new AppError(500, error.message);
}

async function obtenerTicket(id: number): Promise<Ticket> {
  const { data, error } = await db()
    .from('tickets')
    .select(CAMPOS_TICKET)
    .eq('id', id)
    .maybeSingle<Ticket>();
  if (error) throw new AppError(500, error.message);
  if (!data) throw new AppError(404, 'Ticket no encontrado');
  return data;
}

export async function crearTicket(
  usuario: UsuarioActual,
  tipo: TipoTicket,
  valores: Record<string, unknown>
): Promise<Ticket> {
  const { titulo, descripcion, urgencia, datos } = procesarFormulario(tipo, valores);

  const { data, error } = await db()
    .from('tickets')
    .insert({ tipo, titulo, descripcion, urgencia, datos, solicitante_id: usuario.id })
    .select(CAMPOS_TICKET)
    .single<Ticket>();
  if (error) throw new AppError(500, error.message);

  await registrarEvento(data.id, usuario.id, 'creacion', 'Ticket creado');
  return data;
}

export async function listarMios(usuario: UsuarioActual): Promise<Ticket[]> {
  const { data, error } = await db()
    .from('tickets')
    .select(CAMPOS_TICKET)
    .eq('solicitante_id', usuario.id)
    .order('creado_en', { ascending: false })
    .returns<Ticket[]>();
  if (error) throw new AppError(500, error.message);
  return data;
}

export async function listarTodos(estado?: EstadoTicket): Promise<Ticket[]> {
  let consulta = db().from('tickets').select(CAMPOS_TICKET).order('creado_en', { ascending: false });
  if (estado) consulta = consulta.eq('estado', estado);
  const { data, error } = await consulta.returns<Ticket[]>();
  if (error) throw new AppError(500, error.message);
  return data;
}

// Devuelve el ticket solo si el usuario puede verlo. Un solicitante únicamente ve
// los suyos; respondemos 404 (no 403) para no revelar que el de otra persona existe.
export async function obtenerTicketPara(usuario: UsuarioActual, id: number): Promise<Ticket> {
  const ticket = await obtenerTicket(id);
  if (usuario.rol !== 'administracion' && ticket.solicitante_id !== usuario.id) {
    throw new AppError(404, 'Ticket no encontrado');
  }
  return ticket;
}

export async function obtenerDetalle(
  usuario: UsuarioActual,
  id: number
): Promise<{ ticket: Ticket; eventos: TicketEvento[]; lectura_previa: string | null }> {
  const ticket = await obtenerTicketPara(usuario, id);
  const previa = await lecturaPrevia(usuario.id, id); // antes de que el frontend lo marque como visto

  const { data, error } = await db()
    .from('ticket_eventos')
    .select('*, autor:perfiles!autor_id(nombre, correo)')
    .eq('ticket_id', id)
    .order('creado_en', { ascending: true })
    .returns<TicketEvento[]>();
  if (error) throw new AppError(500, error.message);

  // El guardado en el banco de conocimiento es interno: el solicitante nunca lo ve
  const eventos =
    usuario.rol === 'administracion' ? data : data.filter((e) => e.tipo !== 'banco_conocimiento');

  return { ticket, eventos, lectura_previa: previa };
}

// "Aceptar" un ticket: pasa de creado -> asignado a quien lo acepta
export async function asignarme(usuario: UsuarioActual, id: number): Promise<Ticket> {
  // El filtro estado='creado' evita que dos administradores lo acepten a la vez
  const { data, error } = await db()
    .from('tickets')
    .update({ estado: 'asignado', asignado_a: usuario.id })
    .eq('id', id)
    .eq('estado', 'creado')
    .select(CAMPOS_TICKET)
    .maybeSingle<Ticket>();
  if (error) throw new AppError(500, error.message);
  if (!data) throw new AppError(409, 'El ticket no existe o ya fue asignado');

  await registrarEvento(id, usuario.id, 'asignacion', `Asignado a ${nombreDe(usuario)}`);
  // Quien acepta empieza a "ver" el ticket desde ahora: lo anterior (p. ej. imágenes que el
  // solicitante subió al crearlo) no debe aparecerle como novedad.
  await marcarVisto(usuario.id, id);
  return data;
}

// Solo quien tiene asignado el ticket puede atenderlo
function exigirResponsable(ticket: Ticket, usuario: UsuarioActual): void {
  if (ticket.asignado_a !== usuario.id) {
    throw new AppError(403, 'Solo quien tiene asignado el ticket puede modificarlo');
  }
}

// Todo ticket cerrado debe quedar con un paso que cuente cómo se resolvió. Se cumple si ya hay un paso
// registrado desde que se empezó a trabajar (después del cambio a "En proceso") o si llega uno junto con el cierre.
export async function asegurarPasoFinal(
  usuario: UsuarioActual,
  id: number,
  pasoFinal?: string
): Promise<void> {
  const ticket = await obtenerTicket(id);
  if (ticket.estado !== 'en_proceso') return; // los demás estados ya los rechaza quien finaliza
  exigirResponsable(ticket, usuario);

  if (pasoFinal) {
    await registrarEvento(id, usuario.id, 'paso', pasoFinal);
    return;
  }
  const { data, error } = await db()
    .from('ticket_eventos')
    .select('tipo')
    .eq('ticket_id', id)
    .in('tipo', ['paso', 'cambio_estado'])
    .order('creado_en', { ascending: false })
    .limit(1)
    .returns<{ tipo: TipoEvento }[]>();
  if (error) throw new AppError(500, error.message);
  if (data[0]?.tipo !== 'paso') {
    throw new AppError(422, 'Antes de finalizar registra un paso final que cuente cómo se resolvió el ticket');
  }
}

export async function cambiarEstado(
  usuario: UsuarioActual,
  id: number,
  nuevo: EstadoTicket,
  pasoFinal?: string
): Promise<Ticket> {
  const ticket = await obtenerTicket(id);
  exigirResponsable(ticket, usuario);

  if (TRANSICIONES[ticket.estado] !== nuevo) {
    throw new AppError(409, `No se puede pasar de "${ticket.estado}" a "${nuevo}"`);
  }
  if (nuevo === 'finalizado') await asegurarPasoFinal(usuario, id, pasoFinal);

  const { data, error } = await db()
    .from('tickets')
    .update({
      estado: nuevo,
      finalizado_en: nuevo === 'finalizado' ? new Date().toISOString() : null,
    })
    .eq('id', id)
    .eq('estado', ticket.estado)
    .select(CAMPOS_TICKET)
    .maybeSingle<Ticket>();
  if (error) throw new AppError(500, error.message);
  if (!data) throw new AppError(409, 'El ticket cambió mientras lo modificabas; recarga');

  await registrarEvento(id, usuario.id, 'cambio_estado', `${ticket.estado} → ${nuevo}`);
  return data;
}

export async function agregarPaso(
  usuario: UsuarioActual,
  id: number,
  detalle: string
): Promise<void> {
  const ticket = await obtenerTicket(id);
  exigirResponsable(ticket, usuario);

  if (ticket.estado === 'finalizado') {
    throw new AppError(409, 'El ticket ya está finalizado');
  }
  await registrarEvento(id, usuario.id, 'paso', detalle);
}

// Comentarios: los puede escribir quien puede ver el ticket (su solicitante o cualquier
// administrador), mientras no esté finalizado. Quedan en el historial como un evento más.
export async function agregarComentario(
  usuario: UsuarioActual,
  id: number,
  texto: string
): Promise<void> {
  const ticket = await obtenerTicketPara(usuario, id);
  if (ticket.estado === 'finalizado') {
    throw new AppError(409, 'El ticket ya está finalizado');
  }
  await registrarEvento(id, usuario.id, 'comentario', texto);
}

// La urgencia la propone quien crea el ticket, pero cualquier administrador puede corregirla
// (incluso antes de aceptarlo: al triar no hay todavía un responsable). Queda en el historial.
export async function cambiarUrgencia(
  usuario: UsuarioActual,
  id: number,
  nueva: Urgencia
): Promise<Ticket> {
  const ticket = await obtenerTicket(id);
  // Solo requerimientos e incidentes tienen urgencia (las solicitudes no)
  if (!ticket.urgencia) {
    throw new AppError(409, 'Este tipo de ticket no tiene urgencia');
  }
  if (ticket.estado === 'finalizado') throw new AppError(409, 'El ticket ya está finalizado');
  if (ticket.urgencia === nueva) {
    throw new AppError(409, `El ticket ya tiene urgencia ${ETIQUETA_URGENCIA[nueva].toLowerCase()}`);
  }

  // El filtro por la urgencia anterior evita pisar un cambio que otro administrador acaba de hacer
  const { data, error } = await db()
    .from('tickets')
    .update({ urgencia: nueva })
    .eq('id', id)
    .eq('urgencia', ticket.urgencia)
    .select(CAMPOS_TICKET)
    .maybeSingle<Ticket>();
  if (error) throw new AppError(500, error.message);
  if (!data) throw new AppError(409, 'La urgencia cambió mientras la modificabas; recarga');

  await registrarEvento(
    id,
    usuario.id,
    'cambio_urgencia',
    `${ETIQUETA_URGENCIA[ticket.urgencia]} → ${ETIQUETA_URGENCIA[nueva]}`
  );
  return data;
}

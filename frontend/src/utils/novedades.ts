import type { EstadoTicket, Novedad, Ticket, TipoEvento } from '../types/ticket';
import { ETIQUETA_ESTADO } from './formato';

// Qué eventos cuentan como "novedad" (debe coincidir con database/09_novedades_tickets.sql)
const TIPOS_SOLICITANTE: TipoEvento[] = ['asignacion', 'cambio_estado', 'comentario', 'paso', 'adjunto'];
const TIPOS_RESPONSABLE: TipoEvento[] = ['comentario', 'adjunto', 'cambio_urgencia'];

// Tipos de evento que le importan a esta persona en este ticket, según su relación con él
export function tiposQueCuentan(ticket: Ticket, usuarioId: string): Set<TipoEvento> {
  const tipos = new Set<TipoEvento>();
  if (ticket.solicitante_id === usuarioId) TIPOS_SOLICITANTE.forEach((t) => tipos.add(t));
  if (ticket.asignado_a === usuarioId) TIPOS_RESPONSABLE.forEach((t) => tipos.add(t));
  return tipos;
}

const recorte = (t: string, max = 60): string => (t.length > max ? `${t.slice(0, max).trimEnd()}…` : t);

// Frase corta de lo último que pasó en el ticket, para la tarjeta
export function textoNovedad(n: Pick<Novedad, 'ultimo_tipo' | 'ultimo_detalle' | 'ultimo_autor'>): string {
  const quien = n.ultimo_autor ?? 'Alguien';
  const detalle = n.ultimo_detalle ?? '';
  switch (n.ultimo_tipo) {
    case 'asignacion':
      return `${quien} aceptó el ticket`;
    case 'cambio_estado': {
      // el detalle guarda "asignado → en_proceso": mostramos solo el estado nuevo, con su nombre bonito
      const destino = detalle.split('→').pop()?.trim() ?? '';
      return `Pasó a ${ETIQUETA_ESTADO[destino as EstadoTicket] ?? destino}`;
    }
    case 'comentario':
      return `${quien} comentó: “${recorte(detalle)}”`;
    case 'paso':
      return `${quien} registró un paso: “${recorte(detalle)}”`;
    case 'adjunto':
      return `${quien} adjuntó una imagen`;
    case 'cambio_urgencia':
      return `${quien} cambió la urgencia (${detalle})`;
    default:
      return 'Hay novedades en este ticket';
  }
}

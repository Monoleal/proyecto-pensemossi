import type { EstadoTicket, TipoEvento, TipoTicket, Urgencia } from '../types/ticket';

// 7 -> "TCK-0007"
export const numeroTicket = (id: number): string => `TCK-${String(id).padStart(4, '0')}`;

export const ETIQUETA_ESTADO: Record<EstadoTicket, string> = {
  creado: 'Creado',
  asignado: 'Asignado',
  en_proceso: 'En proceso',
  finalizado: 'Finalizado',
};

export const ETIQUETA_TIPO: Record<TipoTicket, string> = {
  solicitud: 'Solicitud',
  requerimiento: 'Requerimiento',
  incidente: 'Incidente',
};

export const ETIQUETA_URGENCIA: Record<Urgencia, string> = {
  baja: 'Urgencia baja',
  media: 'Urgencia media',
  alta: 'Urgencia alta',
};

export const ETIQUETA_EVENTO: Record<TipoEvento, string> = {
  creacion: 'Creación',
  cambio_estado: 'Cambio de estado',
  asignacion: 'Asignación',
  paso: 'Paso realizado',
  comentario: 'Comentario',
  adjunto: 'Imagen adjunta',
  cambio_urgencia: 'Cambio de urgencia',
  banco_conocimiento: 'Banco de conocimiento',
};

export const nombreDe = (p?: { nombre: string | null; correo: string } | null): string =>
  p ? (p.nombre ?? p.correo) : '—';

export const formatoFecha = (iso: string): string =>
  new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

// En un catch el error llega como "unknown": hay que comprobar qué es
export const mensajeDe = (e: unknown): string =>
  e instanceof Error ? e.message : 'Error desconocido';

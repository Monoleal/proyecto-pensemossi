import type { EstadoTicket, TipoTicket } from '../types/ticket';

// 7 -> "TCK-0007"
export const numeroTicket = (id: number): string => `TCK-${String(id).padStart(4, '0')}`;

export const ETIQUETA_ESTADO: Record<EstadoTicket, string> = {
  creado: 'Creado',
  asignado: 'Asignado',
  en_proceso: 'En proceso',
  finalizado: 'Finalizado',
};

export const ETIQUETA_TIPO: Record<TipoTicket, string> = {
  administrativo: 'Administrativo',
  tecnico: 'Técnico',
};

export const formatoFecha = (iso: string): string =>
  new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

// En un catch el error llega como "unknown": hay que comprobar qué es
export const mensajeDe = (e: unknown): string =>
  e instanceof Error ? e.message : 'Error desconocido';

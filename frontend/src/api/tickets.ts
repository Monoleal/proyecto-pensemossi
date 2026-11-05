import type { FormularioDef } from '../types/formulario';
import type { Adjunto, EstadoTicket, Novedad, Perfil, Ticket, TicketEvento, TipoTicket, Urgencia } from '../types/ticket';
import { peticion } from './cliente';

export const obtenerYo = () => peticion<Perfil>('/yo');
export const listarUsuariosDev = () => peticion<Perfil[]>('/dev/usuarios');

export const listarMios = () => peticion<Ticket[]>('/tickets/mios');
export const listarTodos = (estado?: EstadoTicket) =>
  peticion<Ticket[]>(estado ? `/tickets?estado=${estado}` : '/tickets');
export const obtenerDetalle = (id: number) =>
  peticion<{ ticket: Ticket; eventos: TicketEvento[]; adjuntos: Adjunto[]; lectura_previa: string | null }>(
    `/tickets/${id}`
  );

// Novedades (punto rojo): lo que otras personas hicieron desde la última visita a cada ticket
export const listarNovedades = () => peticion<Novedad[]>('/tickets/novedades');
// "Ya vi este ticket" hasta la fecha del último evento que alcancé a ver
export const marcarVisto = (id: number, hasta?: string) =>
  peticion<{ ok: boolean }>(`/tickets/${id}/visto`, { method: 'POST', body: JSON.stringify({ hasta }) });

export const listarFormularios = () => peticion<FormularioDef[]>('/formularios');
export const crearTicket = (tipo: TipoTicket, valores: Record<string, string>) =>
  peticion<Ticket>('/tickets', { method: 'POST', body: JSON.stringify({ tipo, valores }) });

export const asignarTicket = (id: number) =>
  peticion<Ticket>(`/tickets/${id}/asignar`, { method: 'POST' });
export const cambiarEstado = (id: number, estado: 'en_proceso' | 'finalizado', pasoFinal?: string) =>
  peticion<Ticket>(`/tickets/${id}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ estado, paso_final: pasoFinal || undefined }),
  });
export const agregarPaso = (id: number, detalle: string) =>
  peticion<{ ok: boolean }>(`/tickets/${id}/pasos`, {
    method: 'POST',
    body: JSON.stringify({ detalle }),
  });

// La imagen se envía tal cual (binario); el nombre original va codificado en una cabecera
export const subirAdjunto = (ticketId: number, archivo: File) =>
  peticion<Adjunto>(`/tickets/${ticketId}/adjuntos`, {
    method: 'POST',
    headers: { 'Content-Type': archivo.type, 'x-nombre-archivo': encodeURIComponent(archivo.name) },
    body: archivo,
  });

// Valores que el usuario ya usó antes: { ods: ['1123542', ...], cw: [...] }
export const obtenerSugerencias = (tipo: TipoTicket) =>
  peticion<Record<string, string[]>>(`/formularios/${tipo}/sugerencias`);

export const cambiarUrgencia = (id: number, urgencia: Urgencia) =>
  peticion<Ticket>(`/tickets/${id}/urgencia`, { method: 'PATCH', body: JSON.stringify({ urgencia }) });

export const agregarComentario = (id: number, texto: string) =>
  peticion<{ ok: boolean }>(`/tickets/${id}/comentarios`, {
    method: 'POST',
    body: JSON.stringify({ texto }),
  });

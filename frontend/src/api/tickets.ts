import type { FormularioDef } from '../types/formulario';
import type { EstadoTicket, Perfil, Ticket, TicketEvento, TipoTicket } from '../types/ticket';
import { peticion } from './cliente';

export const obtenerYo = () => peticion<Perfil>('/yo');
export const listarUsuariosDev = () => peticion<Perfil[]>('/dev/usuarios');

export const listarMios = () => peticion<Ticket[]>('/tickets/mios');
export const listarTodos = (estado?: EstadoTicket) =>
  peticion<Ticket[]>(estado ? `/tickets?estado=${estado}` : '/tickets');
export const obtenerDetalle = (id: number) =>
  peticion<{ ticket: Ticket; eventos: TicketEvento[] }>(`/tickets/${id}`);

export const listarFormularios = () => peticion<FormularioDef[]>('/formularios');
export const crearTicket = (tipo: TipoTicket, valores: Record<string, string>) =>
  peticion<Ticket>('/tickets', { method: 'POST', body: JSON.stringify({ tipo, valores }) });

export const asignarTicket = (id: number) =>
  peticion<Ticket>(`/tickets/${id}/asignar`, { method: 'POST' });
export const cambiarEstado = (id: number, estado: 'en_proceso' | 'finalizado') =>
  peticion<Ticket>(`/tickets/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) });
export const agregarPaso = (id: number, detalle: string) =>
  peticion<{ ok: boolean }>(`/tickets/${id}/pasos`, {
    method: 'POST',
    body: JSON.stringify({ detalle }),
  });

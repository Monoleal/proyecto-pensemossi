import type { EstadoTicket, Perfil, Ticket, TicketEvento } from '../types/ticket';
import { peticion } from './cliente';

export const obtenerYo = () => peticion<Perfil>('/yo');
export const listarUsuariosDev = () => peticion<Perfil[]>('/dev/usuarios');

export const listarMios = () => peticion<Ticket[]>('/tickets/mios');
export const listarTodos = (estado?: EstadoTicket) =>
  peticion<Ticket[]>(estado ? `/tickets?estado=${estado}` : '/tickets');
export const obtenerDetalle = (id: number) =>
  peticion<{ ticket: Ticket; eventos: TicketEvento[] }>(`/tickets/${id}`);

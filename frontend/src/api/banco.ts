import type { EntradaBanco } from '../types/ticket';
import { peticion } from './cliente';

export interface DatosBanco {
  resumen: string;
  etiquetas: string[];
}

export const listarBanco = (q?: string, etiqueta?: string) => {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (etiqueta) params.set('etiqueta', etiqueta);
  const texto = params.toString();
  return peticion<EntradaBanco[]>(`/banco${texto ? `?${texto}` : ''}`);
};

export const listarEtiquetasBanco = () =>
  peticion<{ nombre: string; usos: number }[]>('/banco/etiquetas');

export const obtenerEntradaDeTicket = (ticketId: number) =>
  peticion<EntradaBanco | null>(`/banco/ticket/${ticketId}`);

// finalizar=true: finaliza el ticket y lo guarda en el banco en una sola operación
export const guardarEnBanco = (ticketId: number, datos: DatosBanco, finalizar: boolean, pasoFinal?: string) =>
  peticion<{ ok: boolean }>(`/tickets/${ticketId}/banco`, {
    method: 'POST',
    body: JSON.stringify({ ...datos, finalizar, paso_final: pasoFinal || undefined }),
  });

export const editarEntradaBanco = (id: number, cambios: Partial<DatosBanco> & { activo?: boolean }) =>
  peticion<EntradaBanco>(`/banco/${id}`, { method: 'PATCH', body: JSON.stringify(cambios) });

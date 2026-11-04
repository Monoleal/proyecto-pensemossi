import type {
  EventoInv,
  FilaCarga,
  OpcionesInv,
  RecursoDef,
  RecursoId,
  VistaPreviaCarga,
  Ambito,
} from '../types/inventario';
import { peticion } from './cliente';

let esquemaEnCache: Promise<RecursoDef[]> | null = null;
// El esquema no cambia mientras la página está abierta: se pide una sola vez
export function obtenerEsquema(): Promise<RecursoDef[]> {
  if (!esquemaEnCache) {
    esquemaEnCache = peticion<RecursoDef[]>('/inventario/esquema').catch((e) => {
      esquemaEnCache = null;
      throw e;
    });
  }
  return esquemaEnCache;
}

export const listarInventario = <T>(recurso: RecursoId) => peticion<T[]>(`/inventario/${recurso}`);
export const obtenerOpciones = () => peticion<OpcionesInv>('/inventario/opciones');
export const crearInventario = <T>(recurso: RecursoId, valores: Record<string, unknown>) =>
  peticion<T>(`/inventario/${recurso}`, { method: 'POST', body: JSON.stringify(valores) });
export const editarInventario = <T>(recurso: RecursoId, id: number, cambios: Record<string, unknown>) =>
  peticion<T>(`/inventario/${recurso}/${id}`, { method: 'PATCH', body: JSON.stringify(cambios) });
export const listarEventos = (ambito?: Ambito, limite = 40) =>
  peticion<EventoInv[]>(`/inventario/eventos?limite=${limite}${ambito ? `&ambito=${ambito}` : ''}`);
export const importarInventario = (recurso: RecursoId, filas: FilaCarga[], aplicar: boolean, archivo?: string) =>
  peticion<VistaPreviaCarga>(`/inventario/${recurso}/importar`, {
    method: 'POST',
    body: JSON.stringify({ archivo, aplicar, filas }),
  });

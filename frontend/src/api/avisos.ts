import type { AvisoAdmin, AvisoPublico, DatosAviso } from '../types/aviso';
import { peticion } from './cliente';

// Público: funciona sin sesión (lo usa la pantalla de login)
export const listarAvisosActivos = () => peticion<AvisoPublico[]>('/avisos/activos');

// Solo administración
export const listarAvisos = () => peticion<AvisoAdmin[]>('/avisos');
export const crearAviso = (datos: DatosAviso) =>
  peticion<AvisoAdmin>('/avisos', { method: 'POST', body: JSON.stringify(datos) });
export const editarAviso = (id: number, cambios: Partial<DatosAviso>) =>
  peticion<AvisoAdmin>(`/avisos/${id}`, { method: 'PATCH', body: JSON.stringify(cambios) });
export const resolverAviso = (id: number) =>
  peticion<AvisoAdmin>(`/avisos/${id}/resolver`, { method: 'POST' });

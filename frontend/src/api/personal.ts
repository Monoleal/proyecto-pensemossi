import type {
  CambioPersonal,
  Empleado,
  FilaPersonal,
  PreviaCarga,
  ResultadoCarga,
} from '../types/personal';
import { peticion } from './cliente';

export const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const listarEmpleados = () => peticion<Empleado[]>('/personal');

// Cuántos cambios del Personal no ha visto este usuario (para el punto rojo)
export const novedadesPersonal = () => peticion<{ sin_leer: number }>('/personal/novedades');
export const listarCambiosPersonal = () =>
  peticion<{ visto_hasta: string; cambios: CambioPersonal[] }>('/personal/cambios');
export const marcarCambiosVistos = () =>
  peticion<{ ok: boolean }>('/personal/cambios/vistos', { method: 'POST' });

// El Excel se envía tal cual (binario). El tipo se fija a mano porque algunos navegadores
// no reconocen la extensión .xlsx y dejarían el Content-Type vacío.
export const previaCarga = (archivo: File, retirar: boolean) =>
  peticion<PreviaCarga>(`/personal/carga/previa?retirar=${retirar ? 1 : 0}`, {
    method: 'POST',
    headers: { 'Content-Type': MIME_XLSX },
    body: archivo,
  });

export const aplicarCarga = (archivo: string, retirar: boolean, filas: FilaPersonal[]) =>
  peticion<ResultadoCarga>('/personal/carga/aplicar', {
    method: 'POST',
    body: JSON.stringify({ archivo, retirar, filas }),
  });

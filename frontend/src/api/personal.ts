import type {
  CambioPersonal,
  DatosEmpleado,
  Empleado,
  FilaPersonal,
  PreviaCarga,
  ResultadoCarga,
} from '../types/personal';
import { ErrorApi, obtenerUsuarioId, peticion } from './cliente';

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

// ---------- Edición desde la plataforma ----------
// "version" es la fecha de última modificación que vio quien edita: si otra persona guardó
// antes, el servidor responde con un conflicto y no se pisa su cambio.

export const agregarEmpleado = (datos: DatosEmpleado & { correo: string }) =>
  peticion<Empleado>('/personal', { method: 'POST', body: JSON.stringify(datos) });

export const editarEmpleado = (id: number, version: string, datos: DatosEmpleado) =>
  peticion<Empleado>(`/personal/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ version, ...datos }),
  });

export const retirarEmpleado = (id: number, version: string) =>
  peticion<Empleado>(`/personal/${id}/retirar`, { method: 'POST', body: JSON.stringify({ version }) });

export const reactivarEmpleado = (id: number, version: string) =>
  peticion<Empleado>(`/personal/${id}/reactivar`, { method: 'POST', body: JSON.stringify({ version }) });

// ---------- Exportar ----------
// No se puede usar un enlace simple: la petición debe llevar la identificación del usuario,
// así que se descarga con fetch y se entrega el archivo al navegador.
export async function exportarExcel(
  estado: 'activos' | 'retirados' | 'todos',
  consulta: string
): Promise<{ blob: Blob; nombre: string }> {
  const headers = new Headers();
  const id = obtenerUsuarioId();
  if (id) headers.set('x-usuario-id', id);
  const r = await fetch(`/api/personal/exportar?estado=${estado}&q=${encodeURIComponent(consulta)}`, { headers });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    throw new ErrorApi(d.error || `Error ${r.status}`, d.detalles ?? []);
  }
  const nombre = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') ?? '')?.[1] ?? 'personal.xlsx';
  return { blob: await r.blob(), nombre };
}

import type { AvisoPublico, SeveridadAviso } from '../types/aviso';

export const ETIQUETA_SEVERIDAD: Record<SeveridadAviso, string> = {
  info: 'Información',
  advertencia: 'Advertencia',
  falla: 'Falla',
};

// Clave para recordar que un usuario ocultó un aviso. Incluye "actualizado_en": si administración
// edita el aviso, la clave cambia y el aviso vuelve a mostrarse.
export const claveAviso = (a: Pick<AvisoPublico, 'id' | 'actualizado_en'>): string => `${a.id}@${a.actualizado_en}`;

const CLAVE_OCULTOS = 'psi-avisos-ocultos';

export function leerOcultos(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_OCULTOS) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function guardarOcultos(claves: string[]): void {
  try {
    localStorage.setItem(CLAVE_OCULTOS, JSON.stringify(claves.slice(-50))); // solo los más recientes
  } catch {
    /* sin almacenamiento: el aviso reaparece al recargar */
  }
}

// <input type="datetime-local"> trabaja en hora local sin zona: convertimos desde y hacia ISO
export const aInputLocal = (iso: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const deInputLocal = (valor: string): string | null => (valor ? new Date(valor).toISOString() : null);

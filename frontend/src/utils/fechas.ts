// Utilidades de meses. Un mes se identifica con una clave "2026-10" (año-mes) que también
// sirve para la URL. Todo se calcula en la hora local del navegador (Colombia).

export const claveMes = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export const mesValido = (s: string | null): s is string => s !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

const partes = (clave: string): [number, number] => {
  const [a, m] = clave.split('-').map(Number);
  return [a, m];
};

export const inicioMes = (clave: string): Date => {
  const [a, m] = partes(clave);
  return new Date(a, m - 1, 1);
};

export const sumarMeses = (clave: string, n: number): string => {
  const [a, m] = partes(clave);
  return claveMes(new Date(a, m - 1 + n, 1));
};

export const diasDelMes = (clave: string): number => {
  const [a, m] = partes(clave);
  return new Date(a, m, 0).getDate();
};

export const etiquetaMes = (clave: string): string =>
  inicioMes(clave).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });

export const etiquetaMesCorta = (clave: string): string =>
  inicioMes(clave).toLocaleDateString('es-CO', { month: 'short' }).replace('.', '');

// ¿Esta fecha (ISO) cae dentro del mes indicado?
export const enMes = (iso: string | null, clave: string): boolean =>
  iso !== null && claveMes(new Date(iso)) === clave;

// 3 h 20 min -> "3 h 20 min"; 2 días y medio -> "2 d 12 h"
export function duracionLegible(ms: number): string {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} min`;
  const horas = Math.floor(min / 60);
  if (horas < 48) return `${horas} h ${min % 60} min`;
  return `${Math.floor(horas / 24)} d ${horas % 24} h`;
}

// "hace 5 minutos", "hace 2 horas", "ayer"... (para mostrar cuándo pasó algo)
export function haceCuanto(iso: string, ahora: number = Date.now()): string {
  const seg = Math.max(0, Math.round((ahora - new Date(iso).getTime()) / 1000));
  const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
  if (seg < 60) return 'hace un momento';
  if (seg < 3600) return rtf.format(-Math.floor(seg / 60), 'minute');
  if (seg < 86400) return rtf.format(-Math.floor(seg / 3600), 'hour');
  return rtf.format(-Math.floor(seg / 86400), 'day');
}

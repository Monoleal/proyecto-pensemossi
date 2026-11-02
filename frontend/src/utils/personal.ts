import type { Perfil } from '../types/ticket';
import type { PermisoApp, TipoCambioPersonal } from '../types/personal';
import { normalizar } from './busqueda';
import type { Empleado } from '../types/personal';

// ¿El usuario tiene este permiso del panel Personal? (el backend también lo exige)
export const tienePermiso = (usuario: Perfil | null, permiso: PermisoApp): boolean =>
  Boolean(usuario?.permisos?.includes(permiso));

// "2024-11-05" -> "5 nov 2024". Se arma a mano para que la zona horaria no mueva el día.
export function formatoDia(iso: string | null): string {
  if (!iso) return '—';
  const [a, m, d] = iso.split('-').map(Number);
  if (!a || !m || !d) return iso;
  return new Date(a, m - 1, d).toLocaleDateString('es-CO', { dateStyle: 'medium' });
}

export const ETIQUETA_CAMBIO: Record<TipoCambioPersonal, string> = {
  alta: 'Nuevo ingreso',
  modificacion: 'Datos modificados',
  baja: 'Retirado',
  reactivacion: 'Reactivado',
};

export const ETIQUETA_CAMPO: Record<string, string> = {
  nombre: 'Nombre',
  ods: 'ODS',
  contrato: 'Contrato',
  fecha_ingreso: 'Fecha de ingreso',
  correo: 'Correo',
};

// Valor de un campo para mostrarlo: las fechas en formato legible, lo vacío como "vacío"
export function valorCampo(campo: string, valor: string | null): string {
  if (valor === null || valor === '') return 'vacío';
  return campo === 'fecha_ingreso' ? formatoDia(valor) : valor;
}

// Todas las palabras escritas deben aparecer (en cualquier orden), sin tildes ni mayúsculas
export function coincideEmpleado(e: Empleado, consulta: string): boolean {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const texto = normalizar(
    [e.nombre, e.ods, e.contrato, e.correo, formatoDia(e.fecha_ingreso)].filter(Boolean).join(' | ')
  );
  return palabras.every((p) => texto.includes(p));
}

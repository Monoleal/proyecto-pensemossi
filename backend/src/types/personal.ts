import type { ClavePersonal } from '../config/personal.js';

export type PermisoApp = 'personal_ver' | 'personal_cargar' | 'personal_editar' | 'personal_exportar';

export interface Empleado {
  id: number;
  nombre: string;
  ods: string | null;
  contrato: string | null;
  fecha_ingreso: string | null; // AAAA-MM-DD
  correo: string;
  activo: boolean;
  retirado_en: string | null;
  creado_en: string;
  actualizado_en: string;
}

// Una fila del Excel ya limpia y validada
export interface FilaPersonal {
  nombre: string;
  ods: string | null;
  contrato: string | null;
  fecha_ingreso: string | null;
  correo: string;
}

export interface ErrorFila {
  fila: number; // número de fila en el Excel
  mensaje: string;
}

export interface LecturaExcel {
  filas: FilaPersonal[];
  errores: ErrorFila[];
  columnas: Partial<Record<ClavePersonal, string>>; // encabezado del Excel que se usó para cada campo
  ignoradas: string[]; // encabezados del Excel que no se reconocieron
}

export type TipoCambioPersonal = 'alta' | 'modificacion' | 'baja' | 'reactivacion';

export interface CambioCampo {
  campo: string;
  antes: string | null;
  despues: string | null;
}

export interface DetalleCarga {
  tipo: TipoCambioPersonal;
  nombre: string;
  correo: string;
  cambios: CambioCampo[];
  manual: boolean; // su último cambio se hizo a mano: la carga lo sobrescribiría
}

export interface ResultadoCarga {
  nuevos: number;
  modificados: number;
  reactivados: number;
  retirados: number;
  sin_cambios: number;
  detalle: DetalleCarga[];
}

export interface CambioPersonal {
  id: number;
  empleado_id: number;
  tipo: TipoCambioPersonal;
  empleado_nombre: string;
  empleado_correo: string;
  detalle: CambioCampo[];
  creado_en: string;
  autor_id: string;
  autor?: { nombre: string | null; correo: string } | null;
}

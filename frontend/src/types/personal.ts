// Misma forma que devuelve el backend (backend/src/types/personal.ts)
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
  actualizado_en: string; // "versión": se envía al editar para detectar ediciones simultáneas
}

export interface FilaPersonal {
  nombre: string;
  ods: string | null;
  contrato: string | null;
  fecha_ingreso: string | null;
  correo: string;
}

// Lo que se envía al crear o editar una persona desde el formulario
export interface DatosEmpleado {
  nombre: string;
  ods: string | null;
  contrato: string | null;
  fecha_ingreso: string | null;
}

export interface ErrorFila {
  fila: number;
  mensaje: string;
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

export interface PreviaCarga {
  filas: FilaPersonal[];
  errores: ErrorFila[];
  columnas: Record<string, string>; // campo -> encabezado del Excel que se usó
  ignoradas: string[];
  resultado: ResultadoCarga | null;
}

export interface CambioPersonal {
  id: number;
  empleado_id: number;
  carga_id: number | null; // null = edición hecha a mano en la plataforma
  tipo: TipoCambioPersonal;
  empleado_nombre: string;
  empleado_correo: string;
  detalle: CambioCampo[];
  creado_en: string;
  autor_id: string;
  autor?: { nombre: string | null; correo: string } | null;
}

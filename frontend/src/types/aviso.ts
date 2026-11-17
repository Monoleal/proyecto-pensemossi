export type SeveridadAviso = 'info' | 'advertencia' | 'falla';
export type EstadoAviso = 'activo' | 'vencido' | 'resuelto';

// Lo que ve cualquiera, incluso sin sesión
export interface AvisoPublico {
  id: number;
  titulo: string;
  mensaje: string;
  severidad: SeveridadAviso;
  servicio: string | null;
  creado_en: string;
  actualizado_en: string;
}

// Lo que ve administración
export interface AvisoAdmin extends AvisoPublico {
  vence_en: string | null;
  resuelto_en: string | null;
  estado: EstadoAviso;
  creador: { nombre: string | null; correo: string } | null;
  resolutor: { nombre: string | null; correo: string } | null;
}

export interface DatosAviso {
  titulo: string;
  mensaje: string;
  severidad: SeveridadAviso;
  servicio: string | null;
  vence_en: string | null;
}

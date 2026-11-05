// Tipos del módulo Inventario. Las definiciones de columnas (ColDef/RecursoDef) llegan del backend
// (GET /api/inventario/esquema), así formulario, tabla y Excel usan siempre las mismas reglas.
export type RecursoId = 'equipos' | 'licencias' | 'usuarios' | 'catalogo';
export type Ambito = 'hardware' | 'software' | 'usuarios';
export type TipoCol = 'texto' | 'textoLargo' | 'numero' | 'fecha' | 'seleccion' | 'relacion';

export interface ColDef {
  clave: string;
  etiqueta: string;
  tipo: TipoCol;
  obligatorio?: boolean;
  maxLongitud?: number;
  ayuda?: string;
  opciones?: { valor: string; etiqueta: string }[];
  relacion?: 'usuario' | 'licencia';
  claveImport?: string;
  etiquetaImport?: string;
  sugerencias?: boolean;
  soloCreacion?: boolean;
  porDefecto?: string;
}

export interface RecursoDef {
  id: RecursoId;
  ambito: Ambito;
  tabla: string;
  entidad: 'equipo' | 'licencia' | 'catalogo' | 'usuario';
  nombre: string;
  nombreSingular: string;
  hoja: string;
  columnas: ColDef[];
}

export type TipoLicencia = 'pago' | 'gratuita' | 'prueba' | 'sin_costo' | 'sin_licencia';

export interface UsuarioInv {
  id: number;
  codigo: string;
  nombre: string;
  correo: string | null;
  cargo: string | null;
  tipo_cuenta: 'persona' | 'area';
  fecha_retiro: string | null;
  observaciones: string | null;
  activo: boolean;
}
export interface CatalogoInv {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoLicencia;
  valor_mensual: number | null;
  observaciones: string | null;
  activo: boolean;
}
export type UsuarioResumen = Pick<UsuarioInv, 'id' | 'codigo' | 'nombre' | 'correo' | 'fecha_retiro' | 'activo'>;
export type CatalogoResumen = Pick<CatalogoInv, 'id' | 'codigo' | 'nombre' | 'tipo' | 'valor_mensual'>;

export interface LicenciaInv {
  id: number;
  usuario_id: number;
  licencia_id: number;
  fecha_asignacion: string | null;
  fecha_fin: string | null;
  observaciones: string | null;
  activo: boolean;
  usuario: UsuarioResumen | null;
  licencia: CatalogoResumen | null;
}
export interface EquipoInv {
  id: number;
  serial: string;
  proveedor: string | null;
  usuario_id: number | null;
  descripcion: string | null;
  generacion: string | null;
  disco: string | null;
  sistema_operativo: string | null;
  tarifa_mensual: number | null;
  fecha_instalacion: string | null;
  fecha_cambio: string | null;
  fecha_retiro: string | null;
  fecha_devolucion: string | null;
  observaciones: string | null;
  activo: boolean;
  usuario: UsuarioResumen | null;
}

export interface OpcionesInv {
  usuarios: Pick<UsuarioInv, 'id' | 'codigo' | 'nombre' | 'activo' | 'fecha_retiro'>[];
  licencias: Pick<CatalogoInv, 'id' | 'codigo' | 'nombre' | 'tipo' | 'valor_mensual'>[];
}

export interface EventoInv {
  id: number;
  ambito: Ambito;
  entidad: string;
  registro_id: number | null;
  accion: 'creacion' | 'edicion' | 'retiro' | 'reactivacion' | 'carga';
  etiqueta: string;
  campos: Record<string, { antes: unknown; despues: unknown }> | null;
  detalle: string | null;
  autor_id: string | null;
  creado_en: string;
  autor: { nombre: string | null; correo: string } | null;
}

export interface CambioPrevio {
  campo: string;
  antes: unknown;
  despues: unknown;
}
export interface FilaPrevia {
  fila: number;
  etiqueta: string;
  cambios: CambioPrevio[];
}
export interface VistaPreviaCarga {
  aplicado: boolean;
  nuevos: number;
  modificados: number;
  sinCambios: number;
  errores: { fila: number; mensaje: string }[];
  totalErrores: number;
  muestraNuevos: FilaPrevia[];
  muestraModificados: FilaPrevia[];
}
export interface FilaCarga {
  fila: number;
  valores: Record<string, unknown>;
}

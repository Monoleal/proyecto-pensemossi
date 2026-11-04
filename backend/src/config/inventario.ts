// =====================================================================
//  DEFINICIÓN DEL INVENTARIO  ← único lugar que hay que tocar para agregar,
//  quitar o renombrar columnas. El backend valida con estas definiciones y
//  el frontend dibuja formularios, tablas, carga y exportación a Excel a
//  partir de ellas (igual que config/formularios.ts con los tickets).
//
//  Las "etiquetas" son también los encabezados del Excel, así que un archivo
//  exportado se puede volver a cargar sin cambios.
//  Si se agrega una columna NUEVA también hay que crearla en la base de datos
//  (database/08_inventario.sql) porque estos datos sí van en columnas propias.
// =====================================================================

export type RecursoId = 'equipos' | 'licencias' | 'usuarios' | 'catalogo';
export type Ambito = 'hardware' | 'software' | 'usuarios';
export type TipoCol = 'texto' | 'textoLargo' | 'numero' | 'fecha' | 'seleccion' | 'relacion';

export interface ColDef {
  clave: string; // columna en la base de datos
  etiqueta: string; // lo que ve el usuario y encabezado del Excel
  tipo: TipoCol;
  obligatorio?: boolean;
  maxLongitud?: number;
  ayuda?: string;
  opciones?: { valor: string; etiqueta: string }[]; // solo 'seleccion'
  relacion?: 'usuario' | 'licencia'; // solo 'relacion': a qué tabla apunta
  claveImport?: string; // nombre del campo al cargar un Excel (en relaciones: el código, p. ej. PSI-014)
  etiquetaImport?: string; // encabezado en el Excel cuando no es la etiqueta (p. ej. "Cód. usuario")
  sugerencias?: boolean; // el formulario sugiere los valores que ya existen
  soloCreacion?: boolean; // no se puede cambiar después de creado
  porDefecto?: string;
}

export interface RecursoDef {
  id: RecursoId;
  ambito: Ambito;
  tabla: string;
  entidad: 'equipo' | 'licencia' | 'catalogo' | 'usuario';
  nombre: string;
  nombreSingular: string;
  hoja: string; // nombre de la hoja de Excel
  columnas: ColDef[];
}

export const TIPOS_CUENTA = [
  { valor: 'persona', etiqueta: 'Persona' },
  { valor: 'area', etiqueta: 'Cuenta de área o servicio' },
];

export const TIPOS_LICENCIA = [
  { valor: 'pago', etiqueta: 'De pago' },
  { valor: 'gratuita', etiqueta: 'Gratuita' },
  { valor: 'prueba', etiqueta: 'Prueba' },
  { valor: 'sin_costo', etiqueta: 'Sin costo registrado' },
  { valor: 'sin_licencia', etiqueta: 'Sin licencia' },
];

export const RECURSOS: RecursoDef[] = [
  {
    id: 'equipos',
    ambito: 'hardware',
    tabla: 'inv_equipos',
    entidad: 'equipo',
    nombre: 'Equipos',
    nombreSingular: 'equipo',
    hoja: 'Equipos',
    columnas: [
      { clave: 'serial', etiqueta: 'Serial interno', tipo: 'texto', obligatorio: true, maxLongitud: 60 },
      { clave: 'proveedor', etiqueta: 'Proveedor', tipo: 'texto', maxLongitud: 80, sugerencias: true },
      {
        clave: 'usuario_id',
        etiqueta: 'Usuario',
        tipo: 'relacion',
        relacion: 'usuario',
        claveImport: 'usuario_codigo',
        etiquetaImport: 'Cód. usuario',
        ayuda: 'Déjalo vacío si el equipo está en bodega.',
      },
      { clave: 'descripcion', etiqueta: 'Descripción', tipo: 'texto', maxLongitud: 200 },
      { clave: 'generacion', etiqueta: 'Generación', tipo: 'texto', maxLongitud: 40, sugerencias: true },
      { clave: 'disco', etiqueta: 'Disco duro', tipo: 'texto', maxLongitud: 60, sugerencias: true },
      { clave: 'sistema_operativo', etiqueta: 'Sistema operativo', tipo: 'texto', maxLongitud: 80, sugerencias: true },
      { clave: 'tarifa_mensual', etiqueta: 'Tarifa mensual antes de IVA (COP)', tipo: 'numero' },
      { clave: 'fecha_instalacion', etiqueta: 'Fecha de instalación', tipo: 'fecha' },
      { clave: 'fecha_cambio', etiqueta: 'Fecha de cambio', tipo: 'fecha', ayuda: 'Cuando otro equipo lo reemplaza. Deja de cobrarse ese día.' },
      { clave: 'fecha_retiro', etiqueta: 'Fecha de retiro', tipo: 'fecha', ayuda: 'Deja de cobrarse ese día.' },
      { clave: 'fecha_devolucion', etiqueta: 'Fecha de devolución', tipo: 'fecha', ayuda: 'Cuando se devolvió al proveedor.' },
      { clave: 'observaciones', etiqueta: 'Observaciones', tipo: 'textoLargo', maxLongitud: 1000 },
    ],
  },
  {
    id: 'licencias',
    ambito: 'software',
    tabla: 'inv_licencias',
    entidad: 'licencia',
    nombre: 'Licencias asignadas',
    nombreSingular: 'licencia asignada',
    hoja: 'Licencias asignadas',
    columnas: [
      {
        clave: 'usuario_id',
        etiqueta: 'Usuario',
        tipo: 'relacion',
        relacion: 'usuario',
        obligatorio: true,
        claveImport: 'usuario_codigo',
        etiquetaImport: 'Cód. usuario',
      },
      {
        clave: 'licencia_id',
        etiqueta: 'Licencia',
        tipo: 'relacion',
        relacion: 'licencia',
        obligatorio: true,
        claveImport: 'licencia_codigo',
        etiquetaImport: 'Cód. licencia',
      },
      { clave: 'fecha_asignacion', etiqueta: 'Fecha de asignación', tipo: 'fecha' },
      {
        clave: 'fecha_fin',
        etiqueta: 'Fecha fin de licencia',
        tipo: 'fecha',
        ayuda: 'Solo si se le quitó la licencia antes de que termine su contrato.',
      },
      { clave: 'observaciones', etiqueta: 'Observaciones', tipo: 'textoLargo', maxLongitud: 1000 },
    ],
  },
  {
    id: 'usuarios',
    ambito: 'usuarios',
    tabla: 'inv_usuarios',
    entidad: 'usuario',
    nombre: 'Usuarios',
    nombreSingular: 'usuario',
    hoja: 'Usuarios',
    columnas: [
      {
        clave: 'codigo',
        etiqueta: 'Código',
        tipo: 'texto',
        maxLongitud: 20,
        soloCreacion: true,
        ayuda: 'Se genera solo (PSI-###) si lo dejas vacío.',
      },
      { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', obligatorio: true, maxLongitud: 150 },
      { clave: 'correo', etiqueta: 'Correo', tipo: 'texto', obligatorio: true, maxLongitud: 150 },
      { clave: 'cargo', etiqueta: 'Cargo', tipo: 'texto', maxLongitud: 120, sugerencias: true },
      {
        clave: 'tipo_cuenta',
        etiqueta: 'Tipo de cuenta',
        tipo: 'seleccion',
        obligatorio: true,
        opciones: TIPOS_CUENTA,
        porDefecto: 'persona',
      },
      {
        clave: 'fecha_retiro',
        etiqueta: 'Fecha de retiro (fin de contrato)',
        tipo: 'fecha',
        ayuda: 'También es la vigencia de sus licencias. Vacía = sin fecha de fin.',
      },
      { clave: 'observaciones', etiqueta: 'Observaciones', tipo: 'textoLargo', maxLongitud: 1000 },
    ],
  },
  {
    id: 'catalogo',
    ambito: 'software',
    tabla: 'inv_licencias_catalogo',
    entidad: 'catalogo',
    nombre: 'Catálogo de licencias',
    nombreSingular: 'licencia del catálogo',
    hoja: 'Catálogo',
    columnas: [
      {
        clave: 'codigo',
        etiqueta: 'Código',
        tipo: 'texto',
        maxLongitud: 20,
        soloCreacion: true,
        ayuda: 'Se genera solo (LPSi-###) si lo dejas vacío.',
      },
      { clave: 'nombre', etiqueta: 'Licencia', tipo: 'texto', obligatorio: true, maxLongitud: 150 },
      {
        clave: 'tipo',
        etiqueta: 'Tipo',
        tipo: 'seleccion',
        obligatorio: true,
        opciones: TIPOS_LICENCIA,
        porDefecto: 'pago',
      },
      { clave: 'valor_mensual', etiqueta: 'Valor mensual (USD)', tipo: 'numero', obligatorio: true, porDefecto: '0' },
      { clave: 'observaciones', etiqueta: 'Observaciones', tipo: 'textoLargo', maxLongitud: 1000 },
    ],
  },
];

export const RECURSO_POR_ID: Record<RecursoId, RecursoDef> = Object.fromEntries(
  RECURSOS.map((r) => [r.id, r])
) as Record<RecursoId, RecursoDef>;

export const esRecursoId = (v: string): v is RecursoId => v in RECURSO_POR_ID;

// Columnas del Excel de personal. Es el ÚNICO lugar que hay que tocar cuando el área
// administrativa defina el formato definitivo: nombres aceptados para cada encabezado,
// cuáles son obligatorios, etc. (Si se agrega un campo NUEVO también hay que agregarlo a la
// tabla "empleados" y a la función SQL personal_cargar.)
//
// Los encabezados se comparan sin tildes, sin mayúsculas y sin signos, así que
// "Fecha de Ingreso", "fecha_ingreso" y "FECHA INGRESO" cuentan como el mismo.

export type ClavePersonal = 'nombre' | 'ods' | 'contrato' | 'fecha_ingreso' | 'correo';

export interface ColumnaPersonal {
  clave: ClavePersonal;
  etiqueta: string; // como se muestra al usuario
  alias: string[]; // encabezados aceptados (ya normalizados)
  obligatoria: boolean;
}

export const COLUMNAS_PERSONAL: ColumnaPersonal[] = [
  {
    clave: 'nombre',
    etiqueta: 'Nombre',
    alias: ['nombre', 'nombres', 'nombre completo', 'empleado', 'colaborador'],
    obligatoria: true,
  },
  { clave: 'ods', etiqueta: 'ODS', alias: ['ods'], obligatoria: false },
  {
    clave: 'contrato',
    etiqueta: 'Contrato',
    alias: ['contrato', 'tipo de contrato', 'no contrato', 'numero de contrato'],
    obligatoria: false,
  },
  {
    clave: 'fecha_ingreso',
    etiqueta: 'Fecha de ingreso',
    alias: ['fecha de ingreso', 'fecha ingreso', 'ingreso', 'fecha de vinculacion'],
    obligatoria: false,
  },
  {
    clave: 'correo',
    etiqueta: 'Correo',
    alias: ['correo', 'correo electronico', 'correo corporativo', 'email', 'e mail'],
    obligatoria: true,
  },
];

export const MAX_FILAS_PERSONAL = 1000;
export const MAX_ARCHIVO_BYTES = 5 * 1024 * 1024;
export const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

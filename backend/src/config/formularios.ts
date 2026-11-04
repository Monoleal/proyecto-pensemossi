import type { TipoTicket } from '../types/ticket.js';

// =====================================================================
//  DEFINICIÓN DE LOS FORMULARIOS  ← único lugar que hay que tocar para
//  agregar, quitar o cambiar campos. El backend valida con estas
//  definiciones y el frontend dibuja el formulario a partir de ellas.
//  No se necesita cambiar la base de datos (los campos van en "datos").
// =====================================================================

export type TipoCampo = 'texto' | 'textoLargo' | 'seleccion';

export interface CampoDef {
  clave: string; // nombre interno (se guarda así en la base de datos)
  etiqueta: string; // lo que ve el usuario
  tipo: TipoCampo;
  obligatorio?: boolean; // por defecto: true
  ayuda?: string; // texto pequeño bajo el campo
  maxLongitud?: number;
  opciones?: { valor: string; etiqueta: string }[]; // solo para 'seleccion'
  valorPorDefecto?: 'nombre_usuario'; // rellena el campo con el nombre de quien crea el ticket
  // Sugiere los valores que esta misma persona ya usó antes en este campo (solo campos de 'datos')
  sugerencias?: boolean;
  // A dónde va el valor: 'datos' (por defecto) o a una columna propia de la tabla tickets
  destino?: 'datos' | 'descripcion' | 'urgencia';
}

export interface FormularioDef {
  tipo: TipoTicket;
  nombre: string;
  descripcion: string;
  campos: CampoDef[];
  // El ticket necesita un título para las listas; se arma con los valores del formulario
  titulo: (valores: Record<string, string>) => string;
}

// Campos que comparten Requerimientos e Incidentes (urgencia y descripción)
const CAMPO_URGENCIA: CampoDef = {
  clave: 'urgencia',
  etiqueta: 'Urgencia',
  tipo: 'seleccion',
  destino: 'urgencia',
  ayuda:
    'Elige según el impacto real. El equipo de administración revisará la urgencia y puede ajustarla si es necesario.',
  opciones: [
    { valor: 'baja', etiqueta: 'Baja — puede esperar' },
    { valor: 'media', etiqueta: 'Media — afecta mi trabajo, pero puedo continuar' },
    { valor: 'alta', etiqueta: 'Alta — no puedo trabajar o afecta a varias personas' },
  ],
};
const CAMPO_DESCRIPCION: CampoDef = {
  clave: 'descripcion',
  etiqueta: 'Descripción',
  tipo: 'textoLargo',
  destino: 'descripcion',
};

export const FORMULARIOS: FormularioDef[] = [
  {
    tipo: 'solicitud',
    nombre: 'Solicitudes',
    descripcion: 'Creación o actualización de usuarios, ODS, contratos, etc.',
    campos: [
      { clave: 'ods', etiqueta: 'ODS', tipo: 'texto', maxLongitud: 100, sugerencias: true },
      { clave: 'cw', etiqueta: 'CW', tipo: 'texto', maxLongitud: 100, sugerencias: true },
      CAMPO_DESCRIPCION,
    ],
    titulo: (v) => `ODS ${v.ods} · CW ${v.cw}`,
  },
  {
    tipo: 'requerimiento',
    nombre: 'Requerimientos',
    descripcion: 'Pedir algo nuevo: aplicaciones, accesos, permisos.',
    campos: [
      { clave: 'requerimiento', etiqueta: 'Requerimiento', tipo: 'texto', maxLongitud: 150 },
      CAMPO_URGENCIA,
      CAMPO_DESCRIPCION,
    ],
    titulo: (v) => v.requerimiento,
  },
  {
    tipo: 'incidente',
    nombre: 'Incidentes',
    descripcion: 'Algo que dejó de funcionar: equipos, daños o cambios.',
    campos: [
      { clave: 'incidente', etiqueta: 'Incidente', tipo: 'texto', maxLongitud: 150 },
      CAMPO_URGENCIA,
      CAMPO_DESCRIPCION,
    ],
    titulo: (v) => v.incidente,
  },
];

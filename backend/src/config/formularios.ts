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

export const FORMULARIOS: FormularioDef[] = [
  {
    tipo: 'administrativo',
    nombre: 'Administrativo',
    descripcion: 'Creación o actualización de usuarios, ODS, contratos, etc.',
    campos: [
      { clave: 'ods', etiqueta: 'ODS', tipo: 'texto', maxLongitud: 100, sugerencias: true },
      { clave: 'cw', etiqueta: 'CW', tipo: 'texto', maxLongitud: 100, sugerencias: true },
      { clave: 'descripcion', etiqueta: 'Descripción', tipo: 'textoLargo', destino: 'descripcion' },
    ],
    titulo: (v) => `ODS ${v.ods} · CW ${v.cw}`,
  },
  {
    tipo: 'tecnico',
    nombre: 'Técnico',
    descripcion: 'Soporte y requerimientos técnicos.',
    campos: [
      { clave: 'requerimiento', etiqueta: 'Requerimiento', tipo: 'texto', maxLongitud: 150 },
      {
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
      },
      { clave: 'descripcion', etiqueta: 'Descripción', tipo: 'textoLargo', destino: 'descripcion' },
    ],
    titulo: (v) => v.requerimiento,
  },
];

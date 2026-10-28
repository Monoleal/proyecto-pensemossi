import type { TipoTicket } from './ticket';

// Misma forma que envía el backend en GET /api/formularios
export interface CampoDef {
  clave: string;
  etiqueta: string;
  tipo: 'texto' | 'textoLargo' | 'seleccion';
  obligatorio: boolean;
  ayuda?: string;
  maxLongitud?: number;
  opciones?: { valor: string; etiqueta: string }[];
  valorPorDefecto?: 'nombre_usuario';
  sugerencias?: boolean;
  destino?: 'datos' | 'descripcion' | 'urgencia';
}

export interface FormularioDef {
  tipo: TipoTicket;
  nombre: string;
  descripcion: string;
  campos: CampoDef[];
}

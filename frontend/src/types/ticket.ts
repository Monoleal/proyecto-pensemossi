// Misma forma que devuelve el backend (backend/src/types/ticket.ts)
export type Rol = 'solicitante' | 'administracion';
export const TIPOS_TICKET = ['solicitud', 'requerimiento', 'incidente'] as const;
export type TipoTicket = (typeof TIPOS_TICKET)[number];
export type EstadoTicket = 'creado' | 'asignado' | 'en_proceso' | 'finalizado';
export type Urgencia = 'baja' | 'media' | 'alta';
export type TipoEvento = 'creacion' | 'cambio_estado' | 'asignacion' | 'paso' | 'comentario' | 'adjunto' | 'cambio_urgencia' | 'banco_conocimiento';

export interface Perfil {
  id: string;
  correo: string;
  nombre: string | null;
  rol: Rol;
}

export interface PersonaResumen {
  nombre: string | null;
  correo: string;
}

export interface Ticket {
  id: number;
  tipo: TipoTicket;
  estado: EstadoTicket;
  titulo: string;
  descripcion: string;
  urgencia: Urgencia | null;
  datos: Record<string, unknown>;
  solicitante_id: string;
  asignado_a: string | null;
  creado_en: string;
  actualizado_en: string;
  finalizado_en: string | null;
  solicitante?: PersonaResumen | null;
  asignado?: PersonaResumen | null;
}

export interface TicketEvento {
  id: number;
  ticket_id: number;
  autor_id: string;
  tipo: TipoEvento;
  detalle: string | null;
  creado_en: string;
  autor?: PersonaResumen | null;
}

export interface Adjunto {
  id: number;
  ticket_id: number;
  subido_por: string;
  ruta: string;
  nombre_original: string;
  tipo_mime: string | null;
  tamano_bytes: number | null;
  creado_en: string;
  url: string | null;
}

// Entrada del banco de conocimiento (mismo formato que devuelve /api/banco)
export interface EntradaBanco {
  id: number;
  ticket_id: number;
  resumen: string;
  activo: boolean;
  creado_en: string;
  actualizado_en: string;
  ticket: { id: number; tipo: string; titulo: string; finalizado_en: string | null } | null;
  creador: PersonaResumen | null;
  etiquetas: string[]; // sin "#"
}

// Una fila por ticket con novedades para la persona (mismo formato que GET /api/tickets/novedades)
export interface Novedad {
  ticket_id: number;
  cantidad: number;
  como_solicitante: boolean; // el ticket es suyo → "Mis tickets"
  como_responsable: boolean; // lo atiende → "Panel"
  ultimo_tipo: TipoEvento;
  ultimo_detalle: string | null;
  ultimo_autor: string | null;
  ultimo_en: string;
}

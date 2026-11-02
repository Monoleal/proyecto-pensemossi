import type { PermisoApp } from './personal.js';

export type Rol = 'solicitante' | 'administracion';
export type TipoTicket = 'administrativo' | 'tecnico';
export type EstadoTicket = 'creado' | 'asignado' | 'en_proceso' | 'finalizado';
export type Urgencia = 'baja' | 'media' | 'alta';
export type TipoEvento = 'creacion' | 'cambio_estado' | 'asignacion' | 'paso' | 'comentario' | 'adjunto' | 'cambio_urgencia';

export interface Perfil {
  id: string;
  correo: string;
  nombre: string | null;
  rol: Rol;
  permisos: PermisoApp[]; // permisos del panel Personal (independientes del rol)
}

// Quién está haciendo la petición (lo fija el middleware de autenticación)
export type UsuarioActual = Perfil;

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
  url: string | null; // enlace firmado temporal (se genera al consultar)
}

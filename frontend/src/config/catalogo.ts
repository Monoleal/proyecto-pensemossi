import type { TipoTicket } from '../types/ticket';

// =====================================================================
//  CATÁLOGO DE "NUEVO TICKET"  ← único lugar para agregar, quitar o
//  reordenar las tarjetas que ve la persona al crear un ticket.
//
//  - Quitar una tarjeta:  borrar su bloque.
//  - Agregar una tarjeta: copiar un bloque y cambiar sus textos.
//  - "tipo" decide qué formulario se abre (los de backend/src/config/formularios.ts).
//  - "icono" es un nombre de components/IconosCatalogo.tsx
//    (usuario-mas, llave, monitor, red, soporte, portapapeles, bombilla).
//  - "id" debe ser único y sin espacios; va en la URL (?opcion=...).
//  La tarjeta elegida no se guarda en el ticket: solo orienta qué formulario abrir.
// =====================================================================

export interface OpcionCatalogo {
  id: string;
  titulo: string;
  descripcion: string;
  icono: string;
  tipo: TipoTicket;
}

export const CATALOGO: OpcionCatalogo[] = [
  {
    id: 'solicitudes',
    titulo: 'Solicitudes',
    descripcion: 'Creación o actualización de usuarios, ODS y contratos.',
    icono: 'usuario-mas',
    tipo: 'solicitud',
  },
  {
    id: 'requerimientos',
    titulo: 'Requerimientos',
    descripcion: 'Necesito algo nuevo: una aplicación, un acceso, permisos o contraseñas.',
    icono: 'llave',
    tipo: 'requerimiento',
  },
  {
    id: 'incidentes',
    titulo: 'Incidentes',
    descripcion: 'Algo dejó de funcionar: fallas, daños o cambios en equipos y periféricos.',
    icono: 'monitor',
    tipo: 'incidente',
  },
];

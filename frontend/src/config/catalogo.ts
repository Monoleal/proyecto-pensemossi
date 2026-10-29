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
    id: 'usuarios',
    titulo: 'Creación de usuarios',
    descripcion: 'Solicita la creación o actualización de usuarios, ODS y contratos.',
    icono: 'usuario-mas',
    tipo: 'administrativo',
  },
  {
    id: 'accesos',
    titulo: 'Aplicaciones y accesos',
    descripcion: 'Problemas para entrar a una aplicación, permisos, contraseñas o accesos.',
    icono: 'llave',
    tipo: 'tecnico',
  },
  {
    id: 'equipos',
    titulo: 'Equipos y periféricos',
    descripcion: 'Fallas o requerimientos de computadores, impresoras, pantallas y otros equipos.',
    icono: 'monitor',
    tipo: 'tecnico',
  },
];

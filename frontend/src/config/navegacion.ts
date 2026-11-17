// Menú lateral: módulos → secciones → opciones. Para agregar un módulo nuevo basta con
// añadir un bloque a MODULOS; si ninguna de sus opciones es visible para el usuario, no se muestra.
// OJO: ocultar una opción NO es seguridad. Los permisos reales siguen en el backend (soloAdmin).
export type Rol = 'solicitante' | 'administracion';

export interface OpcionMenu {
  etiqueta: string;
  ruta: string;
  icono: string; // nombre en components/IconosCatalogo.tsx
  roles: Rol[]; // quién la ve
  proximamente?: boolean; // se muestra deshabilitada con la marca "Pronto"
  novedades?: 'mios' | 'asignados'; // muestra el globo rojo con los tickets con novedades
  nombreCompleto?: string; // se ve al pasar el mouse cuando la etiqueta del menú es abreviada
}

export interface SeccionMenu {
  titulo: string;
  opciones: OpcionMenu[];
}

export interface ModuloMenu {
  id: string;
  etiqueta: string;
  icono: string;
  secciones: SeccionMenu[];
}

const TODOS: Rol[] = ['solicitante', 'administracion'];
const ADMIN: Rol[] = ['administracion'];

export const MODULOS: ModuloMenu[] = [
  {
    id: 'tickets',
    etiqueta: 'Tickets',
    icono: 'ticket',
    secciones: [
      {
        titulo: 'Administración',
        opciones: [
          { etiqueta: 'Panel', ruta: '/panel', icono: 'panel', roles: ADMIN, novedades: 'asignados' },
          { etiqueta: 'Resumen', ruta: '/resumen', icono: 'resumen', roles: ADMIN },
          { etiqueta: 'Avisos', nombreCompleto: 'Avisos a los usuarios', ruta: '/avisos', icono: 'campana', roles: ADMIN },
          { etiqueta: 'Banco', nombreCompleto: 'Banco de conocimiento', ruta: '/banco', icono: 'libro', roles: ADMIN },
        ],
      },
      {
        titulo: 'Mis gestiones',
        opciones: [
          { etiqueta: 'Crear ticket', ruta: '/nuevo-ticket', icono: 'mas', roles: TODOS },
          { etiqueta: 'Mis tickets', ruta: '/mis-tickets', icono: 'lista', roles: TODOS, novedades: 'mios' },
        ],
      },
      {
        titulo: 'Reglas',
        opciones: [
          { etiqueta: 'Reglas', nombreCompleto: 'Protocolos y reglas', ruta: '/reglas', icono: 'escudo', roles: ADMIN, proximamente: true },
        ],
      },
    ],
  },
  {
    id: 'inventario',
    etiqueta: 'Inventario',
    icono: 'inventario',
    secciones: [
      {
        titulo: 'Inventario',
        opciones: [
          { etiqueta: 'Hardware', ruta: '/inventario/hardware', icono: 'monitor', roles: ADMIN },
          { etiqueta: 'Software', ruta: '/inventario/software', icono: 'llave', roles: ADMIN },
          { etiqueta: 'Usuarios', ruta: '/inventario/usuarios', icono: 'personas', roles: ADMIN },
        ],
      },
    ],
  },
];

// Devuelve los módulos con solo lo que el rol puede ver (sin secciones ni módulos vacíos)
export function menuParaRol(rol: Rol): ModuloMenu[] {
  return MODULOS.map((m) => ({
    ...m,
    secciones: m.secciones
      .map((s) => ({ ...s, opciones: s.opciones.filter((o) => o.roles.includes(rol)) }))
      .filter((s) => s.opciones.length > 0),
  })).filter((m) => m.secciones.length > 0);
}

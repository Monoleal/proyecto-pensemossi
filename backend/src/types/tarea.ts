// Tipos compartidos del dominio "tarea" (los reemplazaremos por los de "ticket")
export type Prioridad = 'baja' | 'media' | 'alta';

export const PRIORIDADES: readonly Prioridad[] = ['baja', 'media', 'alta'];

// Forma de una fila de la tabla "tareas"
export interface Tarea {
  id: number;
  titulo: string;
  completada: boolean;
  prioridad: Prioridad;
  creada_en: string;
}

// Lo que el cliente puede enviar al crear (todo opcional: se valida en la ruta)
export type NuevaTarea = Partial<Pick<Tarea, 'titulo' | 'prioridad'>>;

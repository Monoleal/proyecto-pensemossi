// Misma forma que devuelve el backend (src/types/tarea.ts del backend)
export type Prioridad = 'baja' | 'media' | 'alta';

export interface Tarea {
  id: number;
  titulo: string;
  completada: boolean;
  prioridad: Prioridad;
  creada_en: string;
}

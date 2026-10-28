import TareaItem from './TareaItem';
import type { Tarea } from '../types/tarea';

interface Props {
  tareas: Tarea[];
  onAlternar: (tarea: Tarea) => void;
  onBorrar: (id: number) => void;
  guardando: boolean;
}

export default function ListaTareas({ tareas, onAlternar, onBorrar, guardando }: Props) {
  return (
    <ul className="lista">
      {tareas.map((t) => (
        <TareaItem
          key={t.id}
          tarea={t}
          onAlternar={onAlternar}
          onBorrar={onBorrar}
          guardando={guardando}
        />
      ))}
    </ul>
  );
}

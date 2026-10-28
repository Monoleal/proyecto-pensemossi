import type { Tarea } from '../types/tarea';

interface Props {
  tarea: Tarea;
  onAlternar: (tarea: Tarea) => void;
  onBorrar: (id: number) => void;
  guardando: boolean;
}

export default function TareaItem({ tarea, onAlternar, onBorrar, guardando }: Props) {
  // Clases dinámicas: se agrega 'tarea--completada' solo si está completada
  const clase = tarea.completada ? 'tarea tarea--completada' : 'tarea';

  return (
    <li className={clase}>
      <input
        type="checkbox"
        checked={tarea.completada}
        onChange={() => onAlternar(tarea)}
        disabled={guardando}
      />
      <span className="tarea__titulo">{tarea.titulo}</span>
      <small className={`prioridad prioridad--${tarea.prioridad}`}>{tarea.prioridad}</small>
      <button className="btn-borrar" onClick={() => onBorrar(tarea.id)} disabled={guardando}>
        Borrar
      </button>
    </li>
  );
}

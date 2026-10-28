import type { Tarea } from '../types/tarea';

interface Props {
  tareas: Tarea[];
}

// No guarda estado propio: calcula todo a partir de las tareas ("estado derivado")
export default function Resumen({ tareas }: Props) {
  const completadas = tareas.filter((t) => t.completada).length;
  const pendientes = tareas.length - completadas;

  return (
    <div className="resumen">
      <div className="resumen__item">
        <span className="resumen__numero">{tareas.length}</span>
        <span className="resumen__etiqueta">Total</span>
      </div>
      <div className="resumen__item resumen__item--pendientes">
        <span className="resumen__numero">{pendientes}</span>
        <span className="resumen__etiqueta">Pendientes</span>
      </div>
      <div className="resumen__item resumen__item--completadas">
        <span className="resumen__numero">{completadas}</span>
        <span className="resumen__etiqueta">Completadas</span>
      </div>
    </div>
  );
}

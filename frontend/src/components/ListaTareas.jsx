import TareaItem from './TareaItem.jsx';

// Props: tareas (array), onAlternar, onBorrar, guardando
export default function ListaTareas({ tareas, onAlternar, onBorrar, guardando }) {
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

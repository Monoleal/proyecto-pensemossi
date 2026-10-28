// Props: tarea (objeto), onAlternar(tarea), onBorrar(id), guardando
export default function TareaItem({ tarea, onAlternar, onBorrar, guardando }) {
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

import { useState } from 'react';

// Props: onAgregar(titulo, prioridad) -> devuelve una promesa con true/false
//        guardando -> true mientras hay una petición en curso
export default function FormularioTarea({ onAgregar, guardando }) {
  const [titulo, setTitulo] = useState('');
  const [prioridad, setPrioridad] = useState('media');

  async function enviar(e) {
    e.preventDefault();
    if (!titulo.trim()) return;
    const ok = await onAgregar(titulo, prioridad);
    if (ok) setTitulo(''); // solo limpiamos si se guardó bien
  }

  return (
    <form onSubmit={enviar} className="formulario">
      <input
        value={titulo}
        onChange={(e) => setTitulo(e.target.value)}
        placeholder="Nueva tarea..."
        disabled={guardando}
      />
      <select value={prioridad} onChange={(e) => setPrioridad(e.target.value)} disabled={guardando}>
        <option value="baja">Baja</option>
        <option value="media">Media</option>
        <option value="alta">Alta</option>
      </select>
      <button type="submit" disabled={guardando}>
        {guardando ? 'Guardando...' : 'Agregar'}
      </button>
    </form>
  );
}

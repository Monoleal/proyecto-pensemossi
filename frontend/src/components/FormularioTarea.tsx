import { useState, type FormEvent } from 'react';
import type { Prioridad } from '../types/tarea';

interface Props {
  // Devuelve una promesa con true si se guardó bien, false si falló
  onAgregar: (titulo: string, prioridad: Prioridad) => Promise<boolean>;
  guardando: boolean;
}

export default function FormularioTarea({ onAgregar, guardando }: Props) {
  const [titulo, setTitulo] = useState('');
  const [prioridad, setPrioridad] = useState<Prioridad>('media');

  async function enviar(e: FormEvent<HTMLFormElement>) {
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
      <select
        value={prioridad}
        onChange={(e) => setPrioridad(e.target.value as Prioridad)}
        disabled={guardando}
      >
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

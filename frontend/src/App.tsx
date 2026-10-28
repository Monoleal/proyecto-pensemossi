import { useEffect, useState } from 'react';
import FormularioTarea from './components/FormularioTarea';
import ListaTareas from './components/ListaTareas';
import Resumen from './components/Resumen';
import type { Prioridad, Tarea } from './types/tarea';

const API = '/api/tareas';

export default function App() {
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true); // primera carga de la lista
  const [guardando, setGuardando] = useState(false); // mientras se envía una acción

  // Función única para hablar con el backend: lanza un Error si algo sale mal.
  // <T> es el tipo de dato que esperamos recibir (Tarea[], null, etc.)
  async function peticion<T>(url: string, opciones?: RequestInit): Promise<T> {
    const r = await fetch(url, opciones);
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      throw new Error(d.error || `Error ${r.status}`);
    }
    return (r.status === 204 ? null : await r.json()) as T;
  }

  // En un catch el error llega como "desconocido": hay que comprobar qué es
  function mensajeDe(e: unknown): string {
    return e instanceof Error ? e.message : 'Error desconocido';
  }

  async function cargar() {
    try {
      setTareas(await peticion<Tarea[]>(API));
      setError('');
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  // Ejecuta una acción, bloquea los botones mientras dura y recarga la lista.
  // Devuelve true si salió bien (el formulario lo usa para limpiarse).
  async function ejecutar(accion: () => Promise<unknown>): Promise<boolean> {
    setGuardando(true);
    try {
      await accion();
      await cargar();
      return true;
    } catch (e) {
      setError(mensajeDe(e));
      return false;
    } finally {
      setGuardando(false);
    }
  }

  const json = { 'Content-Type': 'application/json' };

  const agregar = (titulo: string, prioridad: Prioridad) =>
    ejecutar(() =>
      peticion<Tarea>(API, {
        method: 'POST',
        headers: json,
        body: JSON.stringify({ titulo, prioridad }),
      })
    );

  const alternar = (t: Tarea) =>
    ejecutar(() =>
      peticion<Tarea>(`${API}/${t.id}`, {
        method: 'PATCH',
        headers: json,
        body: JSON.stringify({ completada: !t.completada }),
      })
    );

  const borrar = (id: number) =>
    ejecutar(() => peticion<null>(`${API}/${id}`, { method: 'DELETE' }));

  return (
    <main className="app">
      <h1>Iniciativa PSI · Tareas</h1>
      <Resumen tareas={tareas} />
      <FormularioTarea onAgregar={agregar} guardando={guardando} />
      {error && <p className="error">Error: {error}</p>}
      {cargando ? (
        <p className="estado">Cargando tareas...</p>
      ) : tareas.length === 0 ? (
        <p className="estado">No hay tareas todavía. ¡Agrega la primera!</p>
      ) : (
        <ListaTareas tareas={tareas} onAlternar={alternar} onBorrar={borrar} guardando={guardando} />
      )}
    </main>
  );
}

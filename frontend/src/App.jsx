import { useEffect, useState } from 'react';
import FormularioTarea from './components/FormularioTarea.jsx';
import ListaTareas from './components/ListaTareas.jsx';
import Resumen from './components/Resumen.jsx';

const API = '/api/tareas';

export default function App() {
  const [tareas, setTareas] = useState([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true); // primera carga de la lista
  const [guardando, setGuardando] = useState(false); // mientras se envía una acción

  // Función única para hablar con el backend: lanza un Error si algo sale mal
  async function peticion(url, opciones) {
    const r = await fetch(url, opciones);
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      throw new Error(d.error || `Error ${r.status}`);
    }
    return r.status === 204 ? null : r.json();
  }

  async function cargar() {
    try {
      setTareas(await peticion(API));
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  // Ejecuta una acción, bloquea los botones mientras dura y recarga la lista.
  // Devuelve true si salió bien (el formulario lo usa para limpiarse).
  async function ejecutar(accion) {
    setGuardando(true);
    try {
      await accion();
      await cargar();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setGuardando(false);
    }
  }

  const json = { 'Content-Type': 'application/json' };

  const agregar = (titulo, prioridad) =>
    ejecutar(() =>
      peticion(API, { method: 'POST', headers: json, body: JSON.stringify({ titulo, prioridad }) })
    );

  const alternar = (t) =>
    ejecutar(() =>
      peticion(`${API}/${t.id}`, {
        method: 'PATCH',
        headers: json,
        body: JSON.stringify({ completada: !t.completada }),
      })
    );

  const borrar = (id) => ejecutar(() => peticion(`${API}/${id}`, { method: 'DELETE' }));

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

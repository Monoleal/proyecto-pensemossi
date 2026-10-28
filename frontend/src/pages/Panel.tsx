import { useEffect, useState } from 'react';
import { asignarTicket, listarTodos } from '../api/tickets';
import TarjetaTicket from '../components/TarjetaTicket';
import type { EstadoTicket, Ticket } from '../types/ticket';
import { ETIQUETA_ESTADO, mensajeDe } from '../utils/formato';

type Filtro = EstadoTicket | 'todos';
const ESTADOS: EstadoTicket[] = ['creado', 'asignado', 'en_proceso', 'finalizado'];

export default function Panel() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filtro, setFiltro] = useState<Filtro>('creado'); // arranca en lo pendiente por aceptar
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState<number | null>(null); // id del ticket que se está aceptando
  const [error, setError] = useState('');

  async function cargar() {
    try {
      setTickets(await listarTodos());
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

  async function aceptar(id: number) {
    setOcupado(id);
    try {
      await asignarTicket(id);
      await cargar();
    } catch (e) {
      setError(mensajeDe(e));
      await cargar(); // por si otro administrador lo aceptó primero
    } finally {
      setOcupado(null);
    }
  }

  // Todo se calcula a partir de la lista: no hay estados duplicados
  const contar = (estado: EstadoTicket) => tickets.filter((t) => t.estado === estado).length;
  const visibles = filtro === 'todos' ? tickets : tickets.filter((t) => t.estado === filtro);

  return (
    <section>
      <h1>Panel de administración</h1>
      {error && <p className="error">{error}</p>}

      <div className="contadores">
        <button
          className={filtro === 'todos' ? 'contador activo' : 'contador'}
          onClick={() => setFiltro('todos')}
        >
          <span className="contador__numero">{tickets.length}</span>
          <span className="contador__etiqueta">Todos</span>
        </button>
        {ESTADOS.map((e) => (
          <button
            key={e}
            className={filtro === e ? 'contador activo' : 'contador'}
            onClick={() => setFiltro(e)}
          >
            <span className="contador__numero">{contar(e)}</span>
            <span className="contador__etiqueta">{ETIQUETA_ESTADO[e]}</span>
          </button>
        ))}
      </div>

      {cargando ? (
        <p className="estado">Cargando tickets...</p>
      ) : visibles.length === 0 ? (
        <p className="estado">No hay tickets en esta categoría.</p>
      ) : (
        <ul className="tarjetas">
          {visibles.map((t) => (
            <TarjetaTicket
              key={t.id}
              ticket={t}
              mostrarSolicitante
              acciones={
                t.estado === 'creado' && (
                  <button onClick={() => aceptar(t.id)} disabled={ocupado === t.id}>
                    {ocupado === t.id ? 'Aceptando...' : 'Aceptar ticket'}
                  </button>
                )
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}

import { useEffect, useState } from 'react';
import { listarMios } from '../api/tickets';
import TarjetaTicket from '../components/TarjetaTicket';
import { useFiltrosUrl, valido } from '../hooks/useFiltrosUrl';
import type { EstadoTicket, Ticket } from '../types/ticket';
import { coincide } from '../utils/busqueda';
import { ETIQUETA_ESTADO, mensajeDe } from '../utils/formato';

const ESTADOS: EstadoTicket[] = ['creado', 'asignado', 'en_proceso', 'finalizado'];

export default function MisTickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const { params, consulta, texto, escribirTexto, cambiar, limpiar } = useFiltrosUrl();
  const estado = valido(params.get('estado'), ['todos', ...ESTADOS], 'todos');

  useEffect(() => {
    let activo = true; // evita actualizar el estado si el componente ya se cerró
    listarMios()
      .then((d) => activo && setTickets(d))
      .catch((e) => activo && setError(mensajeDe(e)))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, []);

  // Misma búsqueda que el panel (ODS, CW, título, número...), pero con un solo filtro extra
  const visibles = tickets.filter(
    (t) => coincide(t, consulta) && (estado === 'todos' || t.estado === estado)
  );
  const hayFiltros = Boolean(consulta) || estado !== 'todos';

  return (
    <section>
      <h1>Mis tickets</h1>
      {error && <p className="error">{error}</p>}

      {/* Sin tickets no tiene sentido mostrar el buscador */}
      {tickets.length > 0 && (
        <div className="filtros">
          <input
            type="search"
            className="filtros__buscar"
            placeholder="Buscar por ODS, CW, título, número..."
            value={texto}
            onChange={(e) => escribirTexto(e.target.value)}
            aria-label="Buscar en mis tickets"
          />
          <select
            value={estado}
            onChange={(e) => cambiar('estado', e.target.value, 'todos')}
            aria-label="Estado"
          >
            <option value="todos">Todos los estados</option>
            {ESTADOS.map((e) => (
              <option key={e} value={e}>
                {ETIQUETA_ESTADO[e]}
              </option>
            ))}
          </select>
          {hayFiltros && (
            <button type="button" className="btn-secundario" onClick={() => limpiar(['q', 'estado'])}>
              Limpiar filtros
            </button>
          )}
        </div>
      )}

      {cargando ? (
        <p className="estado">Cargando tickets...</p>
      ) : tickets.length === 0 ? (
        <p className="estado">Todavía no has creado tickets.</p>
      ) : visibles.length === 0 ? (
        <p className="estado">Ningún ticket coincide con la búsqueda.</p>
      ) : (
        <>
          <p className="resultados">
            Mostrando {visibles.length} de {tickets.length} tickets
          </p>
          <ul className="tarjetas">
            {visibles.map((t) => (
              <TarjetaTicket key={t.id} ticket={t} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

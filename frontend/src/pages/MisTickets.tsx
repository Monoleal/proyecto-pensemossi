import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listarMios } from '../api/tickets';
import BotonLimpiar from '../components/BotonLimpiar';
import IconoCatalogo from '../components/IconosCatalogo';
import GrupoOpciones from '../components/GrupoOpciones';
import TarjetaTicket from '../components/TarjetaTicket';
import { useNovedades } from '../context/NovedadesContext';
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
  const { porTicket } = useNovedades();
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
          <GrupoOpciones
            etiqueta="Estado"
            valor={estado}
            onCambio={(v) => cambiar('estado', v, 'todos')}
            opciones={[
              { valor: 'todos', etiqueta: 'Todos' },
              ...ESTADOS.map((e) => ({ valor: e, etiqueta: ETIQUETA_ESTADO[e] })),
            ]}
          />
          {hayFiltros && (
            <BotonLimpiar onClick={() => limpiar(['q', 'estado'])} />
          )}
        </div>
      )}

      {cargando ? (
        <p className="estado">Cargando tickets...</p>
      ) : tickets.length === 0 ? (
        // Primera vez (sin tickets): una guía clara hacia la creación, para que nadie se sienta perdido
        <div className="vacio">
          <span className="vacio__icono">
            <IconoCatalogo nombre="portapapeles" tamano={32} />
          </span>
          <h2>Aún no tienes tickets</h2>
          <p>Cuando necesites algo, crea tu primer ticket y aquí podrás seguir su avance.</p>
          <Link to="/nuevo-ticket" className="btn-enlace">
            Crea tu ticket
          </Link>
        </div>
      ) : visibles.length === 0 ? (
        <p className="estado">Ningún ticket coincide con la búsqueda.</p>
      ) : (
        <>
          <p className="resultados">
            Mostrando {visibles.length} de {tickets.length} tickets
          </p>
          <ul className="tarjetas">
            {visibles.map((t) => (
              <TarjetaTicket
                key={t.id}
                ticket={t}
                novedad={porTicket.get(t.id)?.como_solicitante ? porTicket.get(t.id) : undefined}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

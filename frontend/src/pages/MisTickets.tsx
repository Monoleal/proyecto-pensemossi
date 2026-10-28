import { useEffect, useState } from 'react';
import { listarMios } from '../api/tickets';
import InsigniaEstado from '../components/InsigniaEstado';
import type { Ticket } from '../types/ticket';
import { ETIQUETA_TIPO, formatoFecha, mensajeDe, numeroTicket } from '../utils/formato';

export default function MisTickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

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

  return (
    <section>
      <h1>Mis tickets</h1>
      {error && <p className="error">{error}</p>}
      {cargando ? (
        <p className="estado">Cargando tickets...</p>
      ) : tickets.length === 0 ? (
        <p className="estado">Todavía no has creado tickets.</p>
      ) : (
        <ul className="tarjetas">
          {tickets.map((t) => (
            <li key={t.id} className="tarjeta">
              <div className="tarjeta__fila">
                <span className="tarjeta__numero">{numeroTicket(t.id)}</span>
                <InsigniaEstado estado={t.estado} />
              </div>
              <h2 className="tarjeta__titulo">{t.titulo}</h2>
              <p className="tarjeta__meta">
                {ETIQUETA_TIPO[t.tipo]} · {formatoFecha(t.creado_en)}
                {t.asignado && <> · Lo atiende: {t.asignado.nombre ?? t.asignado.correo}</>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

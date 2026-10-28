import { useEffect, useState } from 'react';
import { listarMios } from '../api/tickets';
import TarjetaTicket from '../components/TarjetaTicket';
import type { Ticket } from '../types/ticket';
import { mensajeDe } from '../utils/formato';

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
            <TarjetaTicket key={t.id} ticket={t} />
          ))}
        </ul>
      )}
    </section>
  );
}

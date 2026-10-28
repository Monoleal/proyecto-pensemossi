import type { TicketEvento } from '../types/ticket';
import { ETIQUETA_EVENTO, formatoFecha, nombreDe } from '../utils/formato';

// Historial del ticket: quién hizo qué y cuándo
export default function LineaTiempo({ eventos }: { eventos: TicketEvento[] }) {
  return (
    <ol className="linea-tiempo">
      {eventos.map((ev) => (
        <li key={ev.id} className={`linea-tiempo__evento linea-tiempo__evento--${ev.tipo}`}>
          <div className="linea-tiempo__cabecera">
            <strong>{ETIQUETA_EVENTO[ev.tipo]}</strong>
            <small>{formatoFecha(ev.creado_en)}</small>
          </div>
          {ev.detalle && <p>{ev.detalle}</p>}
          <small className="linea-tiempo__autor">{nombreDe(ev.autor)}</small>
        </li>
      ))}
    </ol>
  );
}

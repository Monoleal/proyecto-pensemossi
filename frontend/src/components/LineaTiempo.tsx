import type { TicketEvento } from '../types/ticket';
import { ETIQUETA_EVENTO, formatoFecha, nombreDe } from '../utils/formato';

// Historial del ticket: quién hizo qué y cuándo
export default function LineaTiempo({
  eventos,
  esNuevo,
}: {
  eventos: TicketEvento[];
  esNuevo?: (ev: TicketEvento) => boolean; // resalta lo que pasó desde la última visita
}) {
  return (
    <ol className="linea-tiempo">
      {eventos.map((ev) => (
        <li
          key={ev.id}
          id={`evento-${ev.id}`}
          className={`linea-tiempo__evento linea-tiempo__evento--${ev.tipo}${esNuevo?.(ev) ? ' linea-tiempo__evento--nuevo' : ''}`}
        >
          <div className="linea-tiempo__cabecera">
            <strong>{ETIQUETA_EVENTO[ev.tipo]}</strong>
            <small>{formatoFecha(ev.creado_en)}</small>
            {esNuevo?.(ev) && <span className="insignia-nuevo">Nuevo</span>}
          </div>
          {ev.detalle && <p>{ev.detalle}</p>}
          <small className="linea-tiempo__autor">{nombreDe(ev.autor)}</small>
        </li>
      ))}
    </ol>
  );
}

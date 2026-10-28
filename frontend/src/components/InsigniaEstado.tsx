import type { EstadoTicket } from '../types/ticket';
import { ETIQUETA_ESTADO } from '../utils/formato';

export default function InsigniaEstado({ estado }: { estado: EstadoTicket }) {
  return <span className={`insignia insignia--${estado}`}>{ETIQUETA_ESTADO[estado]}</span>;
}

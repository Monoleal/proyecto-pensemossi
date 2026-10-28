import type { Urgencia } from '../types/ticket';
import { ETIQUETA_URGENCIA } from '../utils/formato';

export default function InsigniaUrgencia({ urgencia }: { urgencia: Urgencia }) {
  return (
    <span className={`insignia insignia--urgencia-${urgencia}`}>{ETIQUETA_URGENCIA[urgencia]}</span>
  );
}

import { useState } from 'react';
import { cambiarUrgencia } from '../api/tickets';
import { useNotificaciones } from '../context/NotificacionesContext';
import type { Perfil, Ticket, Urgencia } from '../types/ticket';
import { ETIQUETA_URGENCIA, mensajeDe, numeroTicket } from '../utils/formato';

interface Props {
  ticket: Ticket;
  usuario: Perfil;
  onActualizado: () => Promise<void>;
}

// Permite a cualquier administrador corregir la urgencia de un ticket técnico abierto.
// Quien lo creó solo propone una urgencia; la decisión final es de administración.
export default function AjusteUrgencia({ ticket, usuario, onActualizado }: Props) {
  const { notificar } = useNotificaciones();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  if (usuario.rol !== 'administracion' || ticket.tipo !== 'tecnico' || !ticket.urgencia) return null;
  if (ticket.estado === 'finalizado') return null;

  async function cambiar(nueva: Urgencia) {
    setOcupado(true);
    setError('');
    try {
      await cambiarUrgencia(ticket.id, nueva);
      notificar(`${numeroTicket(ticket.id)}: ${ETIQUETA_URGENCIA[nueva].toLowerCase()}`);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      await onActualizado(); // recarga siempre: así se ve el valor real aunque haya fallado
      setOcupado(false);
    }
  }

  return (
    <section className="ajuste-urgencia">
      <label htmlFor="ajuste-urgencia">Urgencia del ticket</label>
      <select
        id="ajuste-urgencia"
        value={ticket.urgencia}
        disabled={ocupado}
        onChange={(e) => cambiar(e.target.value as Urgencia)}
      >
        <option value="baja">Baja</option>
        <option value="media">Media</option>
        <option value="alta">Alta</option>
      </select>
      <small className="campo__ayuda">
        La propuso quien creó el ticket. Ajústala según el impacto real; el cambio queda en el historial.
      </small>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

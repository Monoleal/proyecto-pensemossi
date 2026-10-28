import { useState, type FormEvent } from 'react';
import { agregarPaso, asignarTicket, cambiarEstado } from '../api/tickets';
import type { Perfil, Ticket } from '../types/ticket';
import DialogoConfirmacion from './DialogoConfirmacion';
import { mensajeDe, nombreDe, numeroTicket } from '../utils/formato';

interface Props {
  ticket: Ticket;
  usuario: Perfil;
  onActualizado: () => Promise<void>; // para que la página recargue el ticket
}

// Lo que puede hacer un administrador con el ticket, según su estado
export default function AccionesTicket({ ticket, usuario, onActualizado }: Props) {
  const [paso, setPaso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [confirmando, setConfirmando] = useState(false); // ¿se está pidiendo confirmar el cierre?

  if (usuario.rol !== 'administracion' || ticket.estado === 'finalizado') return null;

  const esMio = ticket.asignado_a === usuario.id;

  // Ejecuta una acción, muestra errores y recarga el ticket
  async function ejecutar(accion: () => Promise<unknown>) {
    setOcupado(true);
    setError('');
    try {
      await accion();
      await onActualizado();
    } catch (e) {
      setError(mensajeDe(e));
      await onActualizado();
    } finally {
      setOcupado(false);
    }
  }

  async function enviarPaso(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!paso.trim()) return;
    await ejecutar(() => agregarPaso(ticket.id, paso));
    setPaso('');
  }

  return (
    <section className="acciones">
      <h2>Acciones</h2>
      {error && <p className="error">{error}</p>}

      {ticket.estado === 'creado' && (
        <button disabled={ocupado} onClick={() => ejecutar(() => asignarTicket(ticket.id))}>
          Aceptar ticket
        </button>
      )}

      {ticket.estado !== 'creado' && !esMio && (
        <p className="aviso">Este ticket lo atiende {nombreDe(ticket.asignado)}.</p>
      )}

      {ticket.estado === 'asignado' && esMio && (
        <button disabled={ocupado} onClick={() => ejecutar(() => cambiarEstado(ticket.id, 'en_proceso'))}>
          Comenzar a trabajar (En proceso)
        </button>
      )}

      {ticket.estado === 'en_proceso' && esMio && (
        <button disabled={ocupado} onClick={() => setConfirmando(true)}>
          Finalizar ticket
        </button>
      )}

      <DialogoConfirmacion
        abierto={confirmando}
        titulo={`¿Finalizar ${numeroTicket(ticket.id)}?`}
        mensaje="Al finalizarlo el ticket queda cerrado: ya no se podrán agregar pasos, comentarios ni imágenes."
        textoConfirmar="Sí, finalizar"
        ocupado={ocupado}
        onCancelar={() => setConfirmando(false)}
        onConfirmar={async () => {
          await ejecutar(() => cambiarEstado(ticket.id, 'finalizado'));
          setConfirmando(false);
        }}
      />

      {esMio && (
        <form className="acciones__paso" onSubmit={enviarPaso}>
          <label htmlFor="nuevo-paso">Registrar un paso realizado</label>
          <textarea
            id="nuevo-paso"
            rows={3}
            value={paso}
            onChange={(e) => setPaso(e.target.value)}
            disabled={ocupado}
            placeholder="Ej.: Revisé el cable de red y reinicié el equipo"
          />
          <button type="submit" disabled={ocupado || !paso.trim()}>
            Agregar paso
          </button>
        </form>
      )}
    </section>
  );
}

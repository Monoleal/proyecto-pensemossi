import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { listarFormularios, obtenerDetalle } from '../api/tickets';
import AccionesTicket from '../components/AccionesTicket';
import InsigniaEstado from '../components/InsigniaEstado';
import InsigniaUrgencia from '../components/InsigniaUrgencia';
import LineaTiempo from '../components/LineaTiempo';
import { useSesion } from '../context/SesionContext';
import type { FormularioDef } from '../types/formulario';
import type { Ticket, TicketEvento } from '../types/ticket';
import { ETIQUETA_TIPO, formatoFecha, mensajeDe, nombreDe, numeroTicket } from '../utils/formato';

export default function DetalleTicket() {
  const { id } = useParams(); // viene de la URL: /tickets/:id
  const numero = Number(id);
  const navigate = useNavigate();
  const { usuario } = useSesion();

  const [detalle, setDetalle] = useState<{ ticket: Ticket; eventos: TicketEvento[] } | null>(null);
  const [formularios, setFormularios] = useState<FormularioDef[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const recargar = useCallback(async () => {
    try {
      setDetalle(await obtenerDetalle(numero));
      setError('');
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }, [numero]);

  useEffect(() => {
    recargar();
    // Las definiciones de formularios nos dan los nombres bonitos de los campos
    listarFormularios()
      .then(setFormularios)
      .catch(() => {});
  }, [recargar]);

  if (!usuario) return null;
  if (!Number.isInteger(numero)) return <p className="error">Número de ticket no válido</p>;
  if (cargando) return <p className="estado">Cargando ticket...</p>;

  const volver = (
    <button className="btn-secundario" onClick={() => navigate(-1)}>
      ← Volver
    </button>
  );

  if (!detalle) {
    return (
      <section>
        {volver}
        <p className="error">{error || 'No se pudo cargar el ticket'}</p>
      </section>
    );
  }

  const { ticket, eventos } = detalle;
  const campos = formularios.find((f) => f.tipo === ticket.tipo)?.campos ?? [];
  const etiquetaDe = (clave: string) => campos.find((c) => c.clave === clave)?.etiqueta ?? clave;

  return (
    <section className="detalle">
      {volver}

      <header className="detalle__cabecera">
        <span className="tarjeta__numero">{numeroTicket(ticket.id)}</span>
        <div className="tarjeta__insignias">
          {ticket.urgencia && <InsigniaUrgencia urgencia={ticket.urgencia} />}
          <InsigniaEstado estado={ticket.estado} />
        </div>
      </header>

      <h1>{ticket.titulo}</h1>

      <dl className="detalle__datos">
        <dt>Tipo</dt>
        <dd>{ETIQUETA_TIPO[ticket.tipo]}</dd>
        <dt>Solicitado por</dt>
        <dd>{nombreDe(ticket.solicitante)}</dd>
        <dt>Lo atiende</dt>
        <dd>{ticket.asignado ? nombreDe(ticket.asignado) : 'Sin asignar'}</dd>
        <dt>Creado</dt>
        <dd>{formatoFecha(ticket.creado_en)}</dd>
        {ticket.finalizado_en && (
          <>
            <dt>Finalizado</dt>
            <dd>{formatoFecha(ticket.finalizado_en)}</dd>
          </>
        )}
        {Object.entries(ticket.datos).map(([clave, valor]) => (
          <div key={clave} className="detalle__dato-dinamico">
            <dt>{etiquetaDe(clave)}</dt>
            <dd>{String(valor)}</dd>
          </div>
        ))}
      </dl>

      <h2>Descripción</h2>
      <p className="detalle__descripcion">{ticket.descripcion}</p>

      <AccionesTicket ticket={ticket} usuario={usuario} onActualizado={recargar} />

      <h2>Historial</h2>
      <LineaTiempo eventos={eventos} />
    </section>
  );
}

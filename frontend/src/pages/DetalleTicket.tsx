import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { listarFormularios, marcarVisto, obtenerDetalle } from '../api/tickets';
import BotonVolver from '../components/BotonVolver';
import AccionesTicket from '../components/AccionesTicket';
import AjusteUrgencia from '../components/AjusteUrgencia';
import FormularioComentario from '../components/FormularioComentario';
import GaleriaAdjuntos from '../components/GaleriaAdjuntos';
import InsigniaEstado from '../components/InsigniaEstado';
import InsigniaUrgencia from '../components/InsigniaUrgencia';
import LineaTiempo from '../components/LineaTiempo';
import SaltoNuevo from '../components/SaltoNuevo';
import SeccionBanco from '../components/SeccionBanco';
import { useNovedades } from '../context/NovedadesContext';
import { useSesion } from '../context/SesionContext';
import type { FormularioDef } from '../types/formulario';
import type { Adjunto, Ticket, TicketEvento } from '../types/ticket';
import { tiposQueCuentan } from '../utils/novedades';
import { ETIQUETA_TIPO, formatoFecha, mensajeDe, nombreDe, numeroTicket } from '../utils/formato';

export default function DetalleTicket() {
  const { id } = useParams(); // viene de la URL: /tickets/:id
  const numero = Number(id);
  const navigate = useNavigate();
  const { usuario } = useSesion();
  // Avisos que deja la pantalla anterior (p. ej. imágenes que no se pudieron subir)
  const estadoNav = useLocation().state as { avisos?: string[]; recienCreado?: boolean } | null;
  const avisos = estadoNav?.avisos ?? [];
  const recienCreado = estadoNav?.recienCreado === true;

  const [detalle, setDetalle] = useState<{
    ticket: Ticket;
    eventos: TicketEvento[];
    adjuntos: Adjunto[];
  } | null>(null);
  const [formularios, setFormularios] = useState<FormularioDef[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const { quitar, refrescar: refrescarNovedades } = useNovedades();
  // Hasta cuándo había visto este ticket ANTES de abrirlo: se guarda solo la primera vez, para que
  // las marcas "Nuevo" sigan visibles mientras está aquí (aunque ya se marque como visto).
  const visitaPrevia = useRef<string | null | undefined>(undefined);

  const recargar = useCallback(async () => {
    try {
      const d = await obtenerDetalle(numero);
      if (visitaPrevia.current === undefined) visitaPrevia.current = d.lectura_previa;
      setDetalle(d);
      setError('');
      // Lo está viendo: se quita el punto rojo al instante y se avisa al servidor
      quitar(numero);
      const ultimo = d.eventos.length ? d.eventos[d.eventos.length - 1].creado_en : undefined;
      marcarVisto(numero, ultimo)
        .then(refrescarNovedades)
        .catch(() => {});
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }, [numero, quitar, refrescarNovedades]);

  useEffect(() => {
    visitaPrevia.current = undefined; // otro ticket (o recarga completa): se vuelve a leer la visita previa
    recargar();
    // Las definiciones de formularios nos dan los nombres bonitos de los campos
    listarFormularios()
      .then(setFormularios)
      .catch(() => {});
  }, [recargar]);

  if (!usuario) return null;
  if (!Number.isInteger(numero)) return <p className="error">Número de ticket no válido</p>;
  if (cargando) return <p className="estado">Cargando ticket...</p>;

  const volver = <BotonVolver onClick={() => (recienCreado ? navigate('/mis-tickets', { replace: true }) : navigate(-1))}>
      Volver
    </BotonVolver>;

  if (!detalle) {
    return (
      <section>
        {volver}
        <p className="error">{error || 'No se pudo cargar el ticket'}</p>
      </section>
    );
  }

  const { ticket, eventos, adjuntos } = detalle;
  // Quien puede ver el ticket y no está cerrado puede adjuntar imágenes y comentar
  const puedeParticipar =
    ticket.estado !== 'finalizado' &&
    (usuario.rol === 'administracion' || ticket.solicitante_id === usuario.id);
  const pasos = eventos.filter((ev) => ev.tipo === 'paso' && ev.detalle).map((ev) => ev.detalle as string);
  // ¿Ya hay un paso registrado desde que se empezó a trabajar? (el historial va de lo más viejo a lo más nuevo)
  const ultimoRelevante = [...eventos].reverse().find((ev) => ev.tipo === 'paso' || ev.tipo === 'cambio_estado');
  const ultimoPaso = ultimoRelevante?.tipo === 'paso' ? ultimoRelevante.detalle : null;
  const esNuevo = (ev: TicketEvento) =>
    ev.autor_id !== usuario.id &&
    tiposQueCuentan(ticket, usuario.id).has(ev.tipo) &&
    Date.parse(ev.creado_en) > Date.parse(visitaPrevia.current ?? ticket.creado_en);
  const nuevos = eventos.filter(esNuevo);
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

      {avisos.length > 0 && (
        <div className="advertencia">
          <strong>El ticket se creó, pero no se pudieron subir algunas imágenes:</strong>
          <ul>
            {avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          Puedes agregarlas de nuevo más abajo.
        </div>
      )}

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
        {Object.entries(ticket.datos)
          .filter(([clave]) => campos.some((c) => c.clave === clave)) // ignora campos que ya no existen en el formulario
          .map(([clave, valor]) => (
          <div key={clave} className="detalle__dato-dinamico">
            <dt>{etiquetaDe(clave)}</dt>
            <dd>{String(valor)}</dd>
          </div>
        ))}
      </dl>

      <h2>Descripción</h2>
      <p className="detalle__descripcion">{ticket.descripcion}</p>

      <GaleriaAdjuntos
        ticketId={ticket.id}
        adjuntos={adjuntos}
        puedeAgregar={puedeParticipar}
        onActualizado={recargar}
      />

      <AjusteUrgencia ticket={ticket} usuario={usuario} onActualizado={recargar} />
      <AccionesTicket
        ticket={ticket}
        usuario={usuario}
        pasos={pasos}
        ultimoPaso={ultimoPaso}
        onActualizado={recargar}
      />
      <SeccionBanco ticket={ticket} usuario={usuario} pasos={pasos} onActualizado={recargar} />

      <h2>Historial</h2>
      <LineaTiempo eventos={eventos} esNuevo={esNuevo} />
      {nuevos.length > 0 && <SaltoNuevo idEvento={nuevos[0].id} cantidad={nuevos.length} />}
      {puedeParticipar && <FormularioComentario ticketId={ticket.id} onEnviado={recargar} />}
    </section>
  );
}

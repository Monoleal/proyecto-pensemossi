import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Novedad, Ticket } from '../types/ticket';
import { ETIQUETA_TIPO, formatoFecha, nombreDe, numeroTicket } from '../utils/formato';
import InsigniaEstado from './InsigniaEstado';
import InsigniaUrgencia from './InsigniaUrgencia';

interface Props {
  ticket: Ticket;
  mostrarSolicitante?: boolean;
  acciones?: ReactNode; // botones opcionales (cada pantalla decide cuáles)
  novedad?: Novedad; // si hay algo nuevo en el ticket: etiqueta "Nuevo" / "2 nuevos" (el detalle se ve al abrirlo)
}

// Tarjeta reutilizada por "Mis tickets" y por el panel de administración
export default function TarjetaTicket({ ticket: t, mostrarSolicitante, acciones, novedad }: Props) {
  return (
    <li className="tarjeta tarjeta--enlace">
      <div className="tarjeta__fila">
        <Link to={`/tickets/${t.id}`} className="tarjeta__numero tarjeta__numero--enlace">
          {numeroTicket(t.id)}
          {novedad && (
            <span className="insignia-nuevo insignia-nuevo--tarjeta">
              {novedad.cantidad === 1 ? 'Nuevo' : `${novedad.cantidad} nuevos`}
            </span>
          )}
        </Link>
        <div className="tarjeta__insignias">
          {t.urgencia && <InsigniaUrgencia urgencia={t.urgencia} />}
          <InsigniaEstado estado={t.estado} />
        </div>
      </div>
      <h2 className="tarjeta__titulo">
        {t.titulo}
      </h2>
      <p className="tarjeta__meta">
        {ETIQUETA_TIPO[t.tipo]} · {formatoFecha(t.creado_en)}
        {mostrarSolicitante && <> · Solicita: {nombreDe(t.solicitante)}</>}
        {t.asignado && <> · Lo atiende: {nombreDe(t.asignado)}</>}
      </p>
      {/* Va por encima del enlace extendido para que sus botones sigan funcionando */}
      {acciones && <div className="tarjeta__acciones">{acciones}</div>}
    </li>
  );
}

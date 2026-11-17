import { formatoFecha } from '../utils/formato';
import { ETIQUETA_SEVERIDAD } from '../utils/avisos';
import type { SeveridadAviso } from '../types/aviso';
import IconoCatalogo from './IconosCatalogo';

const ICONO: Record<SeveridadAviso, string> = {
  info: 'aviso-info',
  advertencia: 'aviso-advertencia',
  falla: 'aviso-falla',
};

interface Props {
  aviso: { titulo: string; mensaje: string; severidad: SeveridadAviso; servicio: string | null; actualizado_en?: string };
  onCerrar?: () => void; // si se envía, se muestra el botón para ocultar el aviso
}

// Un aviso tal como lo ven los usuarios. La gravedad se indica con icono Y texto (no solo con color).
// El contenido es siempre texto plano: React lo escapa, nunca se interpreta como HTML.
export default function TarjetaAviso({ aviso, onCerrar }: Props) {
  return (
    <article className={`aviso-tarjeta aviso-tarjeta--${aviso.severidad}`}>
      <span className="aviso-tarjeta__icono" aria-hidden="true">
        <IconoCatalogo nombre={ICONO[aviso.severidad]} tamano={22} />
      </span>
      <div className="aviso-tarjeta__cuerpo">
        <span className="aviso-tarjeta__etiqueta">
          {ETIQUETA_SEVERIDAD[aviso.severidad]}
          {aviso.servicio ? ` · ${aviso.servicio}` : ''}
        </span>
        <h3>{aviso.titulo}</h3>
        <p>{aviso.mensaje}</p>
        {aviso.actualizado_en && <small>Actualizado: {formatoFecha(aviso.actualizado_en)}</small>}
      </div>
      {onCerrar && (
        <button type="button" className="aviso-tarjeta__cerrar btn-secundario" onClick={onCerrar} aria-label={`Ocultar el aviso: ${aviso.titulo}`}>
          ×
        </button>
      )}
    </article>
  );
}

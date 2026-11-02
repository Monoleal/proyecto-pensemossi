import type { CambioPersonal } from '../types/personal';
import { nombreDe, formatoFecha } from '../utils/formato';
import { ETIQUETA_CAMBIO, ETIQUETA_CAMPO, valorCampo } from '../utils/personal';

interface Props {
  cambios: CambioPersonal[];
  vistoHasta: string; // lo posterior a esta fecha se resalta como nuevo
  usuarioId: string;
  sinLeer: number;
  ocupado: boolean;
  onMarcarVistos: () => void;
}

// Panel lateral con lo que ha cambiado en el Personal. Lo nuevo (hecho por otra persona
// después de la última visita) se resalta; los cambios propios nunca cuentan como novedad.
export default function PanelCambiosPersonal({
  cambios,
  vistoHasta,
  usuarioId,
  sinLeer,
  ocupado,
  onMarcarVistos,
}: Props) {
  const esNuevo = (c: CambioPersonal) => c.autor_id !== usuarioId && c.creado_en > vistoHasta;

  return (
    <aside className="cambios" aria-label="Cambios recientes del personal">
      <div className="cambios__cabecera">
        <h2>Cambios recientes</h2>
        {sinLeer > 0 && (
          <button type="button" className="btn-secundario" onClick={onMarcarVistos} disabled={ocupado}>
            Marcar como vistos
          </button>
        )}
      </div>
      {sinLeer > 0 && (
        <p className="cambios__resumen">
          <span className="punto-rojo punto-rojo--suelto" aria-hidden="true" />
          {sinLeer === 1 ? '1 cambio sin ver' : `${sinLeer} cambios sin ver`}
        </p>
      )}

      {cambios.length === 0 ? (
        <p className="aviso">Todavía no hay cambios registrados.</p>
      ) : (
        <ul className="cambios__lista">
          {cambios.map((c) => (
            <li key={c.id} className={esNuevo(c) ? 'cambio cambio--nuevo' : 'cambio'}>
              <div className="cambio__fila">
                <span className={`cambio__tipo cambio__tipo--${c.tipo}`}>{ETIQUETA_CAMBIO[c.tipo]}</span>
                {esNuevo(c) && <span className="cambio__nuevo">Nuevo</span>}
              </div>
              <strong className="cambio__nombre">{c.empleado_nombre}</strong>
              {c.detalle.length > 0 && (
                <ul className="cambio__campos">
                  {c.detalle.map((d) => (
                    <li key={d.campo}>
                      {ETIQUETA_CAMPO[d.campo] ?? d.campo}: {valorCampo(d.campo, d.antes)} →{' '}
                      <strong>{valorCampo(d.campo, d.despues)}</strong>
                    </li>
                  ))}
                </ul>
              )}
              <small className="cambio__meta">
                {formatoFecha(c.creado_en)} · {nombreDe(c.autor)} · {c.carga_id === null ? 'edición manual' : 'carga de Excel'}
              </small>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

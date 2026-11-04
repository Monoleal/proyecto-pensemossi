import { useEffect } from 'react';
import type { EventoInv, RecursoDef } from '../../types/inventario';
import { formatoFecha, nombreDe } from '../../utils/formato';

const ACCION: Record<EventoInv['accion'], string> = {
  creacion: 'Creó',
  edicion: 'Editó',
  retiro: 'Retiró',
  reactivacion: 'Reactivó',
  carga: 'Cargó Excel',
};
const ENTIDAD: Record<string, string> = { equipo: 'equipo', licencia: 'licencia asignada', catalogo: 'licencia del catálogo', usuario: 'usuario' };

function texto(v: unknown): string {
  if (v === null || v === undefined || v === '') return 'vacío';
  if (typeof v === 'boolean') return v ? 'sí' : 'no';
  return String(v);
}

// Panel lateral con el historial de cambios (el mismo componente para Hardware y Software)
export default function PanelActividad({ eventos, esquema, abierto, onCerrar }: { eventos: EventoInv[]; esquema: RecursoDef[]; abierto: boolean; onCerrar: () => void }) {
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [abierto, onCerrar]);

  const etiquetaCampo = (e: EventoInv, clave: string) =>
    esquema.find((r) => r.entidad === e.entidad)?.columnas.find((c) => c.clave === clave)?.etiqueta ?? clave;

  return (
    <>
    {abierto && <div className="actividad__velo" onClick={onCerrar} aria-hidden="true" />}
    <aside className={`actividad${abierto ? ' actividad--abierto' : ''}`} aria-label="Historial de cambios" aria-hidden={!abierto}>
      <div className="actividad__cabecera">
        <h2>Historial de cambios</h2>
        <button type="button" className="btn-secundario" onClick={onCerrar} aria-label="Cerrar historial" tabIndex={abierto ? 0 : -1}>✕</button>
      </div>
      {eventos.length === 0 && <p className="aviso">Aún no hay cambios registrados.</p>}
      <ul className="actividad__lista">
        {eventos.map((e) => (
          <li key={e.id} className={`actividad__item actividad__item--${e.accion}`}>
            <p className="actividad__titulo">
              <strong>{ACCION[e.accion]}</strong> {e.accion === 'carga' ? e.etiqueta : `${ENTIDAD[e.entidad] ?? e.entidad} ${e.etiqueta}`}
            </p>
            {e.detalle && <p className="actividad__detalle">{e.detalle}</p>}
            {e.campos && (
              <ul className="actividad__cambios">
                {Object.entries(e.campos).map(([campo, c]) => (
                  <li key={campo}>
                    {etiquetaCampo(e, campo)}: <s>{texto(c.antes)}</s> → <b>{texto(c.despues)}</b>
                  </li>
                ))}
              </ul>
            )}
            <p className="actividad__meta">
              {nombreDe(e.autor)} · {formatoFecha(e.creado_en)}
            </p>
          </li>
        ))}
      </ul>
    </aside>
    </>
  );
}

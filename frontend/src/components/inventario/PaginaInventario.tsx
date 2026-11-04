import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { EventoInv, RecursoDef } from '../../types/inventario';
import PanelActividad from './PanelActividad';

export interface Pestana {
  id: string;
  etiqueta: string;
}

interface Props {
  titulo: string;
  descripcion: string;
  pestanas?: Pestana[];
  cargando: boolean;
  error: string;
  eventos: EventoInv[];
  esquema: RecursoDef[];
  children: (vista: string) => ReactNode;
}

// Marco común de las pantallas de inventario: título, pestañas (?vista=), contenido y panel de historial
export default function PaginaInventario({ titulo, descripcion, pestanas = [], cargando, error, eventos, esquema, children }: Props) {
  const [params, setParams] = useSearchParams();
  const pedida = params.get('vista');
  const [historial, setHistorial] = useState(false);
  const vista = pestanas.find((p) => p.id === pedida)?.id ?? pestanas[0]?.id ?? '';

  return (
    <section className="inv">
      <header className="inv__cabecera">
        <div>
          <h1>{titulo}</h1>
          <p className="aviso">{descripcion}</p>
        </div>
        <button type="button" className="btn-secundario inv__historial" onClick={() => setHistorial(true)} aria-expanded={historial}>
          Historial{eventos.length > 0 && <span className="inv__contador">{eventos.length}</span>}
        </button>
      </header>
      {pestanas.length > 1 && (
        <div className="inv__pestanas" role="tablist">
          {pestanas.map((p) => (
            <button
              key={p.id}
              role="tab"
              aria-selected={p.id === vista}
              className={`inv__pestana${p.id === vista ? ' inv__pestana--activa' : ''}`}
              onClick={() => setParams({ vista: p.id }, { replace: true })}
            >
              {p.etiqueta}
            </button>
          ))}
        </div>
      )}
      <PanelActividad eventos={eventos} esquema={esquema} abierto={historial} onCerrar={() => setHistorial(false)} />
      {error && <p className="error">{error}</p>}
      {cargando ? <p className="estado">Cargando...</p> : (
        <div className="inv__principal">{children(vista)}</div>
      )}
    </section>
  );
}

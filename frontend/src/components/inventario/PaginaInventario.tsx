import { useState, type ReactNode } from 'react';
import { useSesion } from '../../context/SesionContext';
import { useSearchParams } from 'react-router-dom';
import type { Ambito, EventoInv, RecursoDef } from '../../types/inventario';
import PanelActividad from './PanelActividad';

export interface Pestana {
  id: string;
  etiqueta: string;
}

interface Props {
  ambito: Ambito;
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
// Último evento que esta persona ya vio (solo se guarda en este navegador; el historial real sigue en la base de datos)
const claveVisto = (ambito: Ambito, usuario: string) => `psi-inv-visto-${ambito}-${usuario}`;
function leerVisto(clave: string): number {
  try {
    return Number(localStorage.getItem(clave)) || 0;
  } catch {
    return 0;
  }
}

export default function PaginaInventario({ ambito, titulo, descripcion, pestanas = [], cargando, error, eventos, esquema, children }: Props) {
  const [params, setParams] = useSearchParams();
  const pedida = params.get('vista');
  const { usuario } = useSesion();
  const clave = claveVisto(ambito, usuario?.id ?? '');
  const [historial, setHistorial] = useState(false);
  const [visto, setVisto] = useState(() => leerVisto(clave));
  // Los cambios que hizo la propia persona no cuentan como novedades
  const sinVer = eventos.filter((e) => e.id > visto && e.autor_id !== usuario?.id).length;
  function abrirHistorial() {
    setHistorial(true);
    const ultimo = Math.max(visto, ...eventos.map((e) => e.id));
    setVisto(ultimo);
    try {
      localStorage.setItem(clave, String(ultimo));
    } catch {
      /* sin almacenamiento: el contador reaparecerá al recargar */
    }
  }
  const vista = pestanas.find((p) => p.id === pedida)?.id ?? pestanas[0]?.id ?? '';

  return (
    <section className="inv">
      <header className="inv__cabecera">
        <div>
          <h1>{titulo}</h1>
          <p className="aviso">{descripcion}</p>
        </div>
        <button type="button" className="btn-secundario inv__historial" onClick={abrirHistorial} aria-expanded={historial}>
          Historial{sinVer > 0 && <span className="inv__contador" aria-label={`${sinVer} cambios sin ver`}>{sinVer}</span>}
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

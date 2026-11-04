import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BotonLimpiar from '../components/BotonLimpiar';
import { listarBanco, listarEtiquetasBanco } from '../api/banco';
import { useFiltrosUrl } from '../hooks/useFiltrosUrl';
import type { EntradaBanco } from '../types/ticket';
import { ETIQUETA_TIPO, formatoFecha, mensajeDe, numeroTicket } from '../utils/formato';
import type { TipoTicket } from '../types/ticket';

// Consulta del banco de conocimiento: buscador + #etiquetas clicables.
// Los filtros viven en la URL (?q=...&etiqueta=vpn), igual que en el panel.
export default function Banco() {
  const { params, consulta, texto, escribirTexto, cambiar, limpiar } = useFiltrosUrl();
  const etiqueta = params.get('etiqueta') ?? '';

  const [entradas, setEntradas] = useState<EntradaBanco[]>([]);
  const [etiquetas, setEtiquetas] = useState<{ nombre: string; usos: number }[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  // Las etiquetas existentes se cargan una vez
  useEffect(() => {
    listarEtiquetasBanco()
      .then(setEtiquetas)
      .catch(() => {});
  }, []);

  // Las entradas se piden al servidor cada vez que cambia la búsqueda (con una pequeña espera al escribir)
  useEffect(() => {
    let activo = true;
    const espera = setTimeout(() => {
      listarBanco(consulta, etiqueta)
        .then((d) => {
          if (!activo) return;
          setEntradas(d);
          setError('');
        })
        .catch((e) => activo && setError(mensajeDe(e)))
        .finally(() => activo && setCargando(false));
    }, 250);
    return () => {
      activo = false;
      clearTimeout(espera);
    };
  }, [consulta, etiqueta]);

  const hayFiltros = Boolean(consulta) || Boolean(etiqueta);

  return (
    <section>
      <h1>Banco de conocimiento</h1>
      <p className="aviso banco__intro">Soluciones de tickets ya resueltos, para consultar cómo se atendieron casos parecidos.</p>
      {error && <p className="error">{error}</p>}

      <div className="filtros">
        <input
          type="search"
          className="filtros__buscar"
          placeholder="Buscar en soluciones, títulos o #etiquetas..."
          value={texto}
          onChange={(e) => escribirTexto(e.target.value)}
          aria-label="Buscar en el banco de conocimiento"
        />
        {hayFiltros && (
          <BotonLimpiar onClick={() => limpiar(['q', 'etiqueta'])} />
        )}
      </div>

      {etiquetas.length > 0 && (
        <div className="banco__etiquetas" role="group" aria-label="Filtrar por etiqueta">
          {etiquetas.map((t) => (
            <button
              key={t.nombre}
              type="button"
              className={`etiqueta etiqueta--filtro${etiqueta === t.nombre ? ' etiqueta--activa' : ''}`}
              aria-pressed={etiqueta === t.nombre}
              onClick={() => cambiar('etiqueta', etiqueta === t.nombre ? '' : t.nombre, '')}
            >
              #{t.nombre} <span>{t.usos}</span>
            </button>
          ))}
        </div>
      )}

      {cargando ? (
        <p className="estado">Cargando...</p>
      ) : entradas.length === 0 ? (
        <p className="estado">
          {hayFiltros
            ? 'Ninguna entrada coincide con la búsqueda.'
            : 'Todavía no hay entradas. Se agregan al finalizar un ticket.'}
        </p>
      ) : (
        <>
          <p className="resultados">{entradas.length} {entradas.length === 1 ? 'entrada' : 'entradas'}</p>
          <ul className="tarjetas">
            {entradas.map((e) => (
              <li key={e.id} className="tarjeta tarjeta--enlace banco-entrada">
                <div className="tarjeta__cabecera">
                  <Link className="tarjeta__numero tarjeta__numero--enlace" to={`/tickets/${e.ticket_id}`}>
                    {numeroTicket(e.ticket_id)}
                  </Link>
                  <small className="aviso">
                    {e.ticket ? ETIQUETA_TIPO[e.ticket.tipo as TipoTicket] : ''}
                    {e.ticket?.finalizado_en ? ` · ${formatoFecha(e.ticket.finalizado_en)}` : ''}
                  </small>
                </div>
                <h2 className="banco-entrada__titulo">{e.ticket?.titulo}</h2>
                <p className="banco-entrada__resumen">{e.resumen}</p>
                <p className="banco-entrada__etiquetas">
                  {e.etiquetas.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className="etiqueta etiqueta--filtro"
                      onClick={() => cambiar('etiqueta', t, '')}
                    >
                      #{t}
                    </button>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

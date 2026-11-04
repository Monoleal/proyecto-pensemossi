import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listarTodos } from '../api/tickets';
import { BarrasDiarias, BarrasHorizontales, BarrasMeses, Leyenda } from '../components/GraficosResumen';
import type { Ticket } from '../types/ticket';
import { duracionLegible, etiquetaMes, etiquetaMesCorta, mesValido, sumarMeses } from '../utils/fechas';
import { mensajeDe } from '../utils/formato';
import { calcularResumen, mesActual, tendencia } from '../utils/resumen';

// Vista mensual para llevar trazabilidad. Todo se calcula en el navegador con los tickets
// ya existentes: con unos ~20 tickets al mes no hace falta un backend aparte.
export default function Resumen() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();

  const actual = mesActual();
  const pedido = params.get('mes');
  const mes = mesValido(pedido) && pedido <= actual ? pedido : actual; // no se navega al futuro

  useEffect(() => {
    listarTodos()
      .then(setTickets)
      .catch((e) => setError(mensajeDe(e)))
      .finally(() => setCargando(false));
  }, []);

  const resumen = useMemo(() => calcularResumen(tickets, mes), [tickets, mes]);
  const meses = useMemo(
    () => tendencia(tickets, actual).map((m) => ({ ...m, etiqueta: etiquetaMesCorta(m.mes) })),
    [tickets, actual]
  );

  function irA(nuevo: string) {
    setParams(nuevo === actual ? {} : { mes: nuevo }, { replace: true });
  }

  const esActual = mes === actual;
  // Las tres primeras llevan a la lista de tickets que las componen; la última es solo un dato
  const tarjetas: { etiqueta: string; valor: string; enlace?: string; color?: string }[] = [
    { etiqueta: 'Creados', valor: String(resumen.creados), enlace: `/panel?mes=${mes}&estado=todos`, color: 'var(--acento)' },
    { etiqueta: 'Finalizados', valor: String(resumen.finalizados), enlace: `/panel?cierre=${mes}&estado=finalizado`, color: 'var(--kpi-verde)' },
    {
      etiqueta: esActual ? 'Abiertos ahora' : 'Abiertos al cierre',
      valor: String(resumen.abiertosAlCierre),
      enlace: `/panel?abiertos=${mes}&estado=todos`,
      color: 'var(--kpi-ambar)',
    },
    {
      etiqueta: 'Tiempo promedio de resolución',
      valor: resumen.tiempoPromedioMs === null ? '—' : duracionLegible(resumen.tiempoPromedioMs),
    },
  ];

  return (
    <section className="resumen">
      <header className="resumen__cabecera">
        <h1>Resumen mensual</h1>
        <div className="selector-mes">
          {/* Un solo control agrupado: flecha · mes · flecha */}
          <div className="selector-mes__grupo" role="group" aria-label="Elegir mes">
            <button
              className="selector-mes__flecha"
              onClick={() => irA(sumarMeses(mes, -1))}
              aria-label="Mes anterior"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </button>
            <strong className="selector-mes__nombre">{etiquetaMes(mes)}</strong>
            <button
              className="selector-mes__flecha"
              onClick={() => irA(sumarMeses(mes, 1))}
              disabled={esActual}
              aria-label="Mes siguiente"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
          </div>
          {!esActual && (
            <button className="btn-mes-actual" onClick={() => irA(actual)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M8 3v4M16 3v4M3 10h18" />
              </svg>
              Mes actual
            </button>
          )}
        </div>
      </header>

      {error && <p className="error">{error}</p>}
      {cargando ? (
        <p className="estado">Cargando resumen...</p>
      ) : (
        <>
          <div className="kpis">
            {tarjetas.map((t) => {
              const contenido = (
                <>
                  <span className="kpi__valor">{t.valor}</span>
                  <span className="kpi__etiqueta">{t.etiqueta}</span>
                </>
              );
              return t.enlace ? (
                <Link
                  key={t.etiqueta}
                  to={t.enlace}
                  className="kpi kpi--enlace"
                  style={{ '--kpi-color': t.color } as CSSProperties}
                  aria-label={`${t.etiqueta}: ${t.valor}. Ver los tickets`}
                >
                  <span className="kpi__flecha" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M7 17L17 7M8 7h9v9" />
                    </svg>
                  </span>
                  {contenido}
                </Link>
              ) : (
                <div key={t.etiqueta} className="kpi">
                  {contenido}
                </div>
              );
            })}
          </div>

          <div className="resumen__rejilla">
            <section className="grafico grafico--ancho">
              <h2>Actividad por día</h2>
              <Leyenda />
              <BarrasDiarias dias={resumen.porDia} />
            </section>

            <section className="grafico grafico--ancho">
              <h2>Últimos 6 meses</h2>
              <Leyenda />
              <BarrasMeses meses={meses} seleccionado={mes} onElegir={irA} />
              <p className="aviso grafico__nota">Pulsa un mes para ver su detalle.</p>
            </section>

            <section className="grafico">
              <h2>Creados por tipo</h2>
              <BarrasHorizontales
                vacio="Sin tickets creados este mes."
                filas={[
                  { etiqueta: 'Solicitudes', valor: resumen.porTipo.solicitud },
                  { etiqueta: 'Requerimientos', valor: resumen.porTipo.requerimiento },
                  { etiqueta: 'Incidentes', valor: resumen.porTipo.incidente },
                ]}
              />
            </section>

            <section className="grafico">
              <h2>Urgencia (requerimientos e incidentes)</h2>
              <BarrasHorizontales
                vacio="Sin requerimientos ni incidentes este mes."
                filas={[
                  { etiqueta: 'Alta', valor: resumen.porUrgencia.alta, color: 'var(--urgencia-alta)' },
                  { etiqueta: 'Media', valor: resumen.porUrgencia.media, color: 'var(--urgencia-media)' },
                  { etiqueta: 'Baja', valor: resumen.porUrgencia.baja, color: 'var(--urgencia-baja)' },
                ]}
              />
            </section>

            <section className="grafico grafico--ancho">
              <h2>Finalizados por administrador</h2>
              <BarrasHorizontales
                vacio="Ningún ticket se finalizó este mes."
                filas={resumen.porAdministrador.map((a) => ({
                  etiqueta: a.nombre,
                  valor: a.finalizados,
                  color: 'var(--finalizado)',
                }))}
              />
            </section>
          </div>
        </>
      )}
    </section>
  );
}

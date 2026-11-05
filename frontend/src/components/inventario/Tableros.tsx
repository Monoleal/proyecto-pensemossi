import type { ReactNode } from 'react';
import { etiquetaMes, sumarMeses } from '../../utils/fechas';
import { mesActual } from '../../utils/resumen';
import { BarrasHorizontales } from '../GraficosResumen';
import type { ResumenHardware, ResumenSoftware } from '../../utils/inventario';
import { cop, fechaCorta, usd } from '../../utils/inventario';

export const Kpi = ({ valor, etiqueta, detalle }: { valor: string; etiqueta: string; detalle?: string }) => (
  <div className="kpi">
    <span className="kpi__valor">{valor}</span>
    <span className="kpi__etiqueta">{etiqueta}</span>
    {detalle && <span className="kpi__detalle">{detalle}</span>}
  </div>
);

const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// Baja suavemente hasta la zona de alertas y le da el foco (para teclado y lectores de pantalla)
export function irAAlertas(id: string) {
  const zona = document.getElementById(id);
  if (!zona) return;
  zona.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' });
  zona.focus({ preventScroll: true });
}
export function volverArriba() {
  document.querySelector('.inv')?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' });
}

// Tarjeta clicable (toda la tarjeta) con la flecha roja del Resumen de tickets
export function KpiAlerta({ valor, etiqueta, destino }: { valor: number; etiqueta: string; destino: string }) {
  return (
    <button
      type="button"
      className="kpi kpi--enlace kpi--alerta"
      onClick={() => irAAlertas(destino)}
      aria-label={`${etiqueta}: ${valor}. Ir a la zona de alertas`}
    >
      <span className="kpi__flecha" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 7l10 10M17 8v9H8" />
        </svg>
      </span>
      <span className="kpi__valor">{valor}</span>
      <span className="kpi__etiqueta">{etiqueta}</span>
    </button>
  );
}

// Encabezado de la zona de alertas, con el enlace para regresar
export function CabeceraAlertas() {
  return (
    <div className="alertas__cabecera">
      <h2>Alertas</h2>
      <button type="button" className="btn-volver alertas__arriba" onClick={volverArriba}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 19V5M6 11l6-6 6 6" />
        </svg>
        Volver arriba
      </button>
    </div>
  );
}
// Total acumulado (mes = null) o un mes concreto. Siempre arranca en "Total".
export function SelectorPeriodo({ mes, onCambio }: { mes: string | null; onCambio: (m: string | null) => void }) {
  const actual = mesActual();
  const mostrado = mes ?? actual;
  const flecha = (d: string) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
  );
  return (
    <div className="periodo" role="group" aria-label="Período del costo">
      <button type="button" className={`periodo__total${mes === null ? ' periodo__total--activo' : ''}`} aria-pressed={mes === null} onClick={() => onCambio(null)}>
        Total
      </button>
      <div className={`selector-mes__grupo${mes === null ? ' periodo__grupo--inactivo' : ''}`} role="group" aria-label="Elegir mes">
        <button type="button" className="selector-mes__flecha" onClick={() => onCambio(sumarMeses(mostrado, -1))} aria-label="Mes anterior">{flecha('M15 6l-6 6 6 6')}</button>
        <button type="button" className="selector-mes__nombre periodo__mes" onClick={() => onCambio(mostrado)} aria-label="Ver costo de este mes">{etiquetaMes(mostrado)}</button>
        <button type="button" className="selector-mes__flecha" onClick={() => onCambio(sumarMeses(mostrado, 1))} disabled={mostrado >= actual} aria-label="Mes siguiente">{flecha('M9 6l6 6-6 6')}</button>
      </div>
    </div>
  );
}

const Grafico = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="grafico"><h2>{titulo}</h2>{children}</section>
);

export function TableroHardware({ r, costoTotal, etiquetaCosto }: { r: ResumenHardware; costoTotal: number; etiquetaCosto: string }) {
  return (
    <>
      <div className="kpis">
        <Kpi valor={String(r.vigentes)} etiqueta="Equipos vigentes" />
        <Kpi valor={cop(r.costoMensual)} etiqueta="Costo mensual (antes de IVA)" />
        <Kpi valor={cop(costoTotal)} etiqueta={etiquetaCosto} />
        <KpiAlerta valor={r.alertas.length} etiqueta="Alertas" destino="alertas-inventario" />
      </div>
      <div className="resumen__rejilla">
        <Grafico titulo="Equipos vigentes por proveedor"><BarrasHorizontales filas={r.porProveedor} vacio="Sin datos." /></Grafico>
        <Grafico titulo="Costo mensual por proveedor">
          <BarrasHorizontales filas={r.costoPorProveedor.map((f) => ({ ...f, texto: cop(f.valor) }))} vacio="Sin tarifas registradas." />
        </Grafico>
        <Grafico titulo="Por sistema operativo"><BarrasHorizontales filas={r.porSistema} vacio="Sin datos." /></Grafico>
        <Grafico titulo="Por generación"><BarrasHorizontales filas={r.porGeneracion} vacio="Sin datos." /></Grafico>
        <section className="grafico grafico--ancho" id="alertas-inventario" tabIndex={-1}>
          <CabeceraAlertas />
          {r.alertas.length === 0 ? <p className="aviso">Sin alertas.</p> : (
            <ul className="inv-alertas">
              {r.alertas.map((a, i) => (
                <li key={i}><span className="inv-alerta">{a.texto}</span> {a.equipo.serial} · {a.equipo.usuario?.nombre ?? 'sin usuario'}</li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

export function TableroSoftware({ r, costoTotal, etiquetaCosto }: { r: ResumenSoftware; costoTotal: number; etiquetaCosto: string }) {
  return (
    <>
      <div className="kpis">
        <Kpi valor={usd(r.costoMensual)} etiqueta="Costo mensual (USD)" />
        <Kpi valor={usd(costoTotal)} etiqueta={etiquetaCosto} />
        <Kpi valor={String(r.activas)} etiqueta="Licencias activas asignadas" />
        <Kpi valor={String(r.personasActivas)} etiqueta="Personas activas" />
        <KpiAlerta valor={r.alertas.length} etiqueta="Alertas" destino="alertas-inventario" />
      </div>
      <div className="resumen__rejilla">
        <Grafico titulo="Asignaciones activas por licencia"><BarrasHorizontales filas={r.porLicencia} vacio="Sin datos." /></Grafico>
        <Grafico titulo="Costo mensual por licencia (USD)">
          <BarrasHorizontales filas={r.costoPorLicencia.map((f) => ({ ...f, texto: usd(f.valor) }))} vacio="Sin costos registrados." />
        </Grafico>
        <section className="grafico grafico--ancho" id="alertas-inventario" tabIndex={-1}>
          <CabeceraAlertas />
          {r.alertas.length === 0 ? <p className="aviso">Sin alertas.</p> : (
            <ul className="inv-alertas">
              {r.alertas.map((a, i) => (
                <li key={i}>
                  <span className="inv-alerta">{a.texto}</span> {a.licencia.usuario?.nombre ?? '?'} · {a.licencia.licencia?.nombre ?? '?'}
                  {a.licencia.venceEn !== null && a.texto.startsWith('Vence') && ` (en ${a.licencia.venceEn} días, ${fechaCorta(a.licencia.usuario?.fecha_retiro ?? a.licencia.fecha_fin)})`}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

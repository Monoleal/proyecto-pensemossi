import type { ReactNode } from 'react';
import { BarrasHorizontales } from '../GraficosResumen';
import type { ResumenHardware, ResumenSoftware } from '../../utils/inventario';
import { cop, fechaCorta, usd } from '../../utils/inventario';

const Kpi = ({ valor, etiqueta }: { valor: string; etiqueta: string }) => (
  <div className="kpi"><span className="kpi__valor">{valor}</span><span className="kpi__etiqueta">{etiqueta}</span></div>
);
const Grafico = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="grafico"><h2>{titulo}</h2>{children}</section>
);

export function TableroHardware({ r }: { r: ResumenHardware }) {
  return (
    <>
      <div className="kpis">
        <Kpi valor={String(r.vigentes)} etiqueta="Equipos vigentes" />
        <Kpi valor={cop(r.costoMensual)} etiqueta="Costo mensual (antes de IVA)" />
        <Kpi valor={String(r.sinTarifa)} etiqueta="Vigentes sin tarifa" />
        <Kpi valor={String(r.alertas.length)} etiqueta="Alertas" />
      </div>
      <div className="resumen__rejilla">
        <Grafico titulo="Equipos vigentes por proveedor"><BarrasHorizontales filas={r.porProveedor} vacio="Sin datos." /></Grafico>
        <Grafico titulo="Costo mensual por proveedor">
          <BarrasHorizontales filas={r.costoPorProveedor.map((f) => ({ ...f, texto: cop(f.valor) }))} vacio="Sin tarifas registradas." />
        </Grafico>
        <Grafico titulo="Por sistema operativo"><BarrasHorizontales filas={r.porSistema} vacio="Sin datos." /></Grafico>
        <Grafico titulo="Por generación"><BarrasHorizontales filas={r.porGeneracion} vacio="Sin datos." /></Grafico>
        <section className="grafico grafico--ancho">
          <h2>Alertas</h2>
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

export function TableroSoftware({ r }: { r: ResumenSoftware }) {
  return (
    <>
      <div className="kpis">
        <Kpi valor={usd(r.costoMensual)} etiqueta="Costo mensual (USD)" />
        <Kpi valor={String(r.activas)} etiqueta="Licencias activas asignadas" />
        <Kpi valor={String(r.personasActivas)} etiqueta="Personas activas" />
        <Kpi valor={String(r.cuentasArea)} etiqueta="Cuentas de área" />
        <Kpi valor={String(r.alertas.length)} etiqueta="Alertas" />
      </div>
      <div className="resumen__rejilla">
        <Grafico titulo="Asignaciones activas por licencia"><BarrasHorizontales filas={r.porLicencia} vacio="Sin datos." /></Grafico>
        <Grafico titulo="Costo mensual por licencia (USD)">
          <BarrasHorizontales filas={r.costoPorLicencia.map((f) => ({ ...f, texto: usd(f.valor) }))} vacio="Sin costos registrados." />
        </Grafico>
        <section className="grafico grafico--ancho">
          <h2>Alertas</h2>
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

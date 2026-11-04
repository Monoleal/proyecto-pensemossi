// Gráficos del resumen hechos con CSS (sin librerías): se adaptan solos al modo oscuro.

interface Fila {
  etiqueta: string;
  valor: number;
  color?: string; // variable CSS, p. ej. 'var(--urgencia-alta)'
  texto?: string; // valor ya formateado (p. ej. dinero); si falta se muestra el número
}

// Barras horizontales: una fila por categoría
export function BarrasHorizontales({ filas, vacio }: { filas: Fila[]; vacio: string }) {
  const max = Math.max(...filas.map((f) => f.valor), 0);
  if (max === 0) return <p className="aviso grafico__vacio">{vacio}</p>;
  return (
    <ul className="barras-h">
      {filas.map((f) => (
        <li key={f.etiqueta}>
          <span className="barras-h__etiqueta" title={f.etiqueta}>{f.etiqueta}</span>
          <span className="barras-h__pista">
            <span
              className="barras-h__barra"
              style={{ width: `${(f.valor / max) * 100}%`, background: f.color ?? 'var(--acento)' }}
            />
          </span>
          <strong className="barras-h__valor">{f.texto ?? f.valor}</strong>
        </li>
      ))}
    </ul>
  );
}

export function Leyenda() {
  return (
    <p className="leyenda">
      <span className="leyenda__item"><i style={{ background: 'var(--acento)' }} /> Creados</span>
      <span className="leyenda__item"><i style={{ background: 'var(--finalizado)' }} /> Finalizados</span>
    </p>
  );
}

interface Dia {
  dia: number;
  creados: number;
  finalizados: number;
}

// Una pareja de barras (creados / finalizados) por día del mes
export function BarrasDiarias({ dias }: { dias: Dia[] }) {
  const max = Math.max(...dias.flatMap((d) => [d.creados, d.finalizados]), 0);
  if (max === 0) return <p className="aviso grafico__vacio">No hubo movimiento este mes.</p>;
  return (
    <div className="barras-v" role="img" aria-label="Tickets creados y finalizados por día del mes">
      {dias.map((d) => (
        <div
          key={d.dia}
          className="barras-v__dia"
          title={`Día ${d.dia}: ${d.creados} creados, ${d.finalizados} finalizados`}
        >
          <div className="barras-v__columnas">
            <span className="barras-v__barra" style={{ height: `${(d.creados / max) * 100}%`, background: 'var(--acento)' }} />
            <span className="barras-v__barra" style={{ height: `${(d.finalizados / max) * 100}%`, background: 'var(--finalizado)' }} />
          </div>
          <small className="barras-v__numero">{d.dia === 1 || d.dia % 5 === 0 ? d.dia : ''}</small>
        </div>
      ))}
    </div>
  );
}

interface MesTendencia {
  mes: string;
  etiqueta: string;
  creados: number;
  finalizados: number;
}

// Comparativo de meses; pulsar uno lo selecciona
export function BarrasMeses({
  meses,
  seleccionado,
  onElegir,
}: {
  meses: MesTendencia[];
  seleccionado: string;
  onElegir: (mes: string) => void;
}) {
  const max = Math.max(...meses.flatMap((m) => [m.creados, m.finalizados]), 0);
  return (
    <div className="barras-v barras-v--meses">
      {meses.map((m) => (
        <button
          key={m.mes}
          type="button"
          className={m.mes === seleccionado ? 'barras-v__dia barras-v__mes activo' : 'barras-v__dia barras-v__mes'}
          title={`${m.etiqueta}: ${m.creados} creados, ${m.finalizados} finalizados`}
          aria-pressed={m.mes === seleccionado}
          onClick={() => onElegir(m.mes)}
        >
          <div className="barras-v__columnas">
            <span className="barras-v__barra" style={{ height: max ? `${(m.creados / max) * 100}%` : '0%', background: 'var(--acento)' }} />
            <span className="barras-v__barra" style={{ height: max ? `${(m.finalizados / max) * 100}%` : '0%', background: 'var(--finalizado)' }} />
          </div>
          <small className="barras-v__numero">{m.etiqueta}</small>
        </button>
      ))}
    </div>
  );
}

interface Props {
  etiqueta: string;
  valor: string;
  opciones: { valor: string; etiqueta: string }[];
  onCambio: (valor: string) => void;
}

// Filtro de pocas opciones como botones segmentados: todas las opciones se ven de una vez y se
// elige con un clic (más rápido que una lista desplegable, y se adapta al tema de la plataforma).
export default function GrupoOpciones({ etiqueta, valor, opciones, onCambio }: Props) {
  return (
    <div className="opciones-grupo">
      <span className="opciones-grupo__etiqueta">{etiqueta}</span>
      <div className="opciones" role="group" aria-label={etiqueta}>
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            className={o.valor === valor ? 'opciones__opcion activa' : 'opciones__opcion'}
            aria-pressed={o.valor === valor}
            onClick={() => onCambio(o.valor)}
          >
            {o.etiqueta}
          </button>
        ))}
      </div>
    </div>
  );
}

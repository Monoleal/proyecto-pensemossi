interface Props {
  texto: string;
  tipo: string;
  urgencia: string;
  asignado: string;
  hayFiltros: boolean;
  onTexto: (valor: string) => void;
  onCambio: (clave: 'tipo' | 'urgencia' | 'asignado', valor: string) => void;
  onLimpiar: () => void;
}

// Solo dibuja los controles; quien decide qué hacer con los valores es el Panel
export default function FiltrosPanel({
  texto,
  tipo,
  urgencia,
  asignado,
  hayFiltros,
  onTexto,
  onCambio,
  onLimpiar,
}: Props) {
  return (
    <div className="filtros">
      <input
        type="search"
        className="filtros__buscar"
        placeholder="Buscar por ODS, CW, título, solicitante, número..."
        value={texto}
        onChange={(e) => onTexto(e.target.value)}
        aria-label="Buscar tickets"
      />

      <select value={tipo} onChange={(e) => onCambio('tipo', e.target.value)} aria-label="Tipo">
        <option value="todos">Todos los tipos</option>
        <option value="administrativo">Administrativo</option>
        <option value="tecnico">Técnico</option>
      </select>

      <select
        value={urgencia}
        onChange={(e) => onCambio('urgencia', e.target.value)}
        aria-label="Urgencia"
      >
        <option value="todas">Cualquier urgencia</option>
        <option value="alta">Urgencia alta</option>
        <option value="media">Urgencia media</option>
        <option value="baja">Urgencia baja</option>
      </select>

      <select
        value={asignado}
        onChange={(e) => onCambio('asignado', e.target.value)}
        aria-label="Responsable"
      >
        <option value="todos">Cualquier responsable</option>
        <option value="mios">Asignados a mí</option>
        <option value="sin_asignar">Sin asignar</option>
      </select>

      {hayFiltros && (
        <button type="button" className="btn-secundario" onClick={onLimpiar}>
          Limpiar filtros
        </button>
      )}
    </div>
  );
}

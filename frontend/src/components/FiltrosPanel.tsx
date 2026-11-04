import BotonLimpiar from './BotonLimpiar';
import GrupoOpciones from './GrupoOpciones';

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

      <GrupoOpciones
        etiqueta="Tipo"
        valor={tipo}
        onCambio={(v) => onCambio('tipo', v)}
        opciones={[
          { valor: 'todos', etiqueta: 'Todos' },
          { valor: 'solicitud', etiqueta: 'Solicitudes' },
          { valor: 'requerimiento', etiqueta: 'Requerimientos' },
          { valor: 'incidente', etiqueta: 'Incidentes' },
        ]}
      />

      <GrupoOpciones
        etiqueta="Urgencia"
        valor={urgencia}
        onCambio={(v) => onCambio('urgencia', v)}
        opciones={[
          { valor: 'todas', etiqueta: 'Todas' },
          { valor: 'alta', etiqueta: 'Alta' },
          { valor: 'media', etiqueta: 'Media' },
          { valor: 'baja', etiqueta: 'Baja' },
        ]}
      />

      <GrupoOpciones
        etiqueta="Responsable"
        valor={asignado}
        onCambio={(v) => onCambio('asignado', v)}
        opciones={[
          { valor: 'todos', etiqueta: 'Todos' },
          { valor: 'mios', etiqueta: 'Asignados a mí' },
          { valor: 'sin_asignar', etiqueta: 'Sin asignar' },
        ]}
      />

      {hayFiltros && (
        <BotonLimpiar onClick={onLimpiar} />
      )}
    </div>
  );
}

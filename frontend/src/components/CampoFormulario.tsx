import type { CampoDef } from '../types/formulario';

interface Props {
  campo: CampoDef;
  valor: string;
  error?: string;
  deshabilitado: boolean;
  onCambio: (clave: string, valor: string) => void;
}

// Dibuja UN campo según su definición (texto, texto largo o lista de opciones).
// Un solo componente sirve para todos los formularios, presentes y futuros.
export default function CampoFormulario({ campo, valor, error, deshabilitado, onCambio }: Props) {
  const id = `campo-${campo.clave}`;
  const comunes = {
    id,
    value: valor,
    disabled: deshabilitado,
    'aria-invalid': Boolean(error),
  };

  return (
    <div className="campo">
      <label htmlFor={id}>
        {campo.etiqueta}
        {campo.obligatorio && <span className="campo__req"> *</span>}
      </label>

      {campo.tipo === 'textoLargo' ? (
        <textarea {...comunes} rows={5} onChange={(e) => onCambio(campo.clave, e.target.value)} />
      ) : campo.tipo === 'seleccion' ? (
        <select {...comunes} onChange={(e) => onCambio(campo.clave, e.target.value)}>
          <option value="">Selecciona...</option>
          {campo.opciones?.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.etiqueta}
            </option>
          ))}
        </select>
      ) : (
        <input type="text" {...comunes} onChange={(e) => onCambio(campo.clave, e.target.value)} />
      )}

      {campo.ayuda && <small className="campo__ayuda">{campo.ayuda}</small>}
      {error && <small className="campo__error">{error}</small>}
    </div>
  );
}

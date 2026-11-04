import { useId, useState, type KeyboardEvent } from 'react';
import { MAX_ETIQUETAS, normalizarEtiqueta } from '../utils/etiquetas';

interface Props {
  valor: string[]; // sin "#"
  onCambio: (etiquetas: string[]) => void;
  sugerencias: string[]; // etiquetas que ya existen en el banco
  deshabilitado?: boolean;
}

// Campo de #etiquetas: se escribe y se confirma con Enter o coma; se normalizan solas
// (minúscula, sin tildes ni espacios) y se sugieren las que ya existen para no duplicar.
export default function SelectorEtiquetas({ valor, onCambio, sugerencias, deshabilitado }: Props) {
  const [texto, setTexto] = useState('');
  const idLista = useId();
  const lleno = valor.length >= MAX_ETIQUETAS;

  function agregar(crudo: string) {
    const etiqueta = normalizarEtiqueta(crudo);
    setTexto('');
    if (etiqueta.length < 2 || valor.includes(etiqueta) || lleno) return;
    onCambio([...valor, etiqueta.slice(0, 30)]);
  }

  function alTeclear(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault(); // Enter no debe enviar el formulario
      agregar(texto);
    } else if (e.key === 'Backspace' && !texto && valor.length > 0) {
      onCambio(valor.slice(0, -1));
    }
  }

  return (
    <div className="etiquetas">
      <div className="etiquetas__caja">
        {valor.map((e) => (
          <span key={e} className="etiqueta etiqueta--editable">
            #{e}
            <button type="button" onClick={() => onCambio(valor.filter((x) => x !== e))} disabled={deshabilitado} aria-label={`Quitar #${e}`}>
              ×
            </button>
          </span>
        ))}
        <input
          type="text"
          value={texto}
          disabled={deshabilitado || lleno}
          list={idLista}
          autoComplete="off"
          placeholder={lleno ? `Máximo ${MAX_ETIQUETAS}` : valor.length ? '' : 'Ej.: vpn, impresora…'}
          aria-label="Agregar etiqueta"
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={alTeclear}
          onBlur={() => texto.trim() && agregar(texto)}
        />
        <datalist id={idLista}>
          {sugerencias.filter((s) => !valor.includes(s)).map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <small>Enter o coma para agregar · hasta {MAX_ETIQUETAS}, en minúscula y sin espacios</small>
    </div>
  );
}

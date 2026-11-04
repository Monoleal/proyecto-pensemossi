import { useEffect, useState } from 'react';
import { listarEtiquetasBanco } from '../api/banco';
import SelectorEtiquetas from './SelectorEtiquetas';

interface Props {
  resumen: string;
  etiquetas: string[];
  onResumen: (v: string) => void;
  onEtiquetas: (v: string[]) => void;
  deshabilitado?: boolean;
}

// Los dos campos del banco (resumen de la solución + #etiquetas). Se reutilizan al finalizar,
// al "Agregar al banco" después y al editar una entrada.
export default function CamposBanco({ resumen, etiquetas, onResumen, onEtiquetas, deshabilitado }: Props) {
  const [sugerencias, setSugerencias] = useState<string[]>([]);

  useEffect(() => {
    listarEtiquetasBanco()
      .then((l) => setSugerencias(l.map((e) => e.nombre)))
      .catch(() => {}); // las sugerencias son opcionales
  }, []);

  return (
    <div className="banco-campos">
      <label>
        ¿Cómo se resolvió?
        <textarea
          rows={5}
          value={resumen}
          maxLength={4000}
          disabled={deshabilitado}
          onChange={(e) => onResumen(e.target.value)}
          placeholder="Resume el problema y la solución para que otro compañero pueda repetirla. No incluyas datos personales ni contraseñas."
        />
      </label>
      <div>
        <span className="banco-campos__titulo">Etiquetas</span>
        <SelectorEtiquetas valor={etiquetas} onCambio={onEtiquetas} sugerencias={sugerencias} deshabilitado={deshabilitado} />
      </div>
    </div>
  );
}

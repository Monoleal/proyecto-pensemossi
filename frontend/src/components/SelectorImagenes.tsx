import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { MAX_IMAGENES, TIPOS_IMAGEN, validarImagen } from '../utils/adjuntos';

interface Props {
  archivos: File[];
  onCambio: (archivos: File[]) => void;
  deshabilitado: boolean;
}

// Elegir imágenes (o pegar un pantallazo con Ctrl+V) y ver su vista previa antes de enviar
export default function SelectorImagenes({ archivos, onCambio, deshabilitado }: Props) {
  const [error, setError] = useState('');

  // Vistas previas: URLs temporales que se liberan cuando ya no se usan
  const previas = useMemo(() => archivos.map((f) => URL.createObjectURL(f)), [archivos]);
  useEffect(() => () => previas.forEach((u) => URL.revokeObjectURL(u)), [previas]);

  function agregar(nuevos: File[]) {
    let mensaje = '';
    const validos: File[] = [];
    for (const f of nuevos) {
      const problema = validarImagen(f);
      if (problema) mensaje = problema;
      else validos.push(f);
    }
    const total = [...archivos, ...validos];
    if (total.length > MAX_IMAGENES) mensaje = `Máximo ${MAX_IMAGENES} imágenes`;
    onCambio(total.slice(0, MAX_IMAGENES));
    setError(mensaje);
  }

  // Pegar pantallazos desde el portapapeles. Solo intervenimos si lo pegado es una imagen.
  useEffect(() => {
    function alPegar(e: ClipboardEvent) {
      if (deshabilitado) return;
      const imagenes = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith('image/')
      );
      if (imagenes.length === 0) return;
      e.preventDefault();
      agregar(imagenes);
    }
    document.addEventListener('paste', alPegar);
    return () => document.removeEventListener('paste', alPegar);
  });

  function alElegir(e: ChangeEvent<HTMLInputElement>) {
    agregar(Array.from(e.target.files ?? []));
    e.target.value = ''; // permite volver a elegir el mismo archivo
  }

  function quitar(indice: number) {
    onCambio(archivos.filter((_, i) => i !== indice));
    setError('');
  }

  return (
    <div className="campo">
      <label htmlFor="imagenes">Imágenes (opcional)</label>
      <input
        id="imagenes"
        type="file"
        accept={TIPOS_IMAGEN.join(',')}
        multiple
        onChange={alElegir}
        disabled={deshabilitado || archivos.length >= MAX_IMAGENES}
      />
      <small className="campo__ayuda">
        Hasta {MAX_IMAGENES} imágenes de máximo 5 MB. También puedes pegar un pantallazo con
        Ctrl+V.
      </small>
      {error && <small className="campo__error">{error}</small>}

      {archivos.length > 0 && (
        <ul className="previas">
          {archivos.map((f, i) => (
            <li key={`${f.name}-${i}`} className="previa">
              <img src={previas[i]} alt={f.name} />
              <button
                type="button"
                className="previa__quitar"
                onClick={() => quitar(i)}
                disabled={deshabilitado}
                aria-label={`Quitar ${f.name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

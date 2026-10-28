import { useState, type ChangeEvent } from 'react';
import { subirAdjunto } from '../api/tickets';
import type { Adjunto } from '../types/ticket';
import { MAX_IMAGENES, TIPOS_IMAGEN, validarImagen } from '../utils/adjuntos';
import { mensajeDe } from '../utils/formato';

interface Props {
  ticketId: number;
  adjuntos: Adjunto[];
  puedeAgregar: boolean;
  onActualizado: () => Promise<void>;
}

export default function GaleriaAdjuntos({ ticketId, adjuntos, puedeAgregar, onActualizado }: Props) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');

  async function alElegir(e: ChangeEvent<HTMLInputElement>) {
    const archivos = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (archivos.length === 0) return;

    if (adjuntos.length + archivos.length > MAX_IMAGENES) {
      setError(`Máximo ${MAX_IMAGENES} imágenes por ticket`);
      return;
    }
    const problema = archivos.map(validarImagen).find(Boolean);
    if (problema) {
      setError(problema);
      return;
    }

    setSubiendo(true);
    setError('');
    try {
      for (const a of archivos) await subirAdjunto(ticketId, a);
    } catch (err) {
      setError(mensajeDe(err));
    } finally {
      setSubiendo(false);
      await onActualizado();
    }
  }

  if (adjuntos.length === 0 && !puedeAgregar) return null;

  return (
    <section className="galeria">
      <h2>Imágenes adjuntas</h2>
      {adjuntos.length === 0 && <p className="aviso">Este ticket no tiene imágenes.</p>}

      <ul className="galeria__lista">
        {adjuntos.map((a) => (
          <li key={a.id}>
            {a.url ? (
              <a href={a.url} target="_blank" rel="noopener noreferrer" title={a.nombre_original}>
                <img src={a.url} alt={a.nombre_original} loading="lazy" />
              </a>
            ) : (
              <span className="aviso">{a.nombre_original} (no disponible)</span>
            )}
          </li>
        ))}
      </ul>

      {puedeAgregar && adjuntos.length < MAX_IMAGENES && (
        <div className="campo">
          <label htmlFor="agregar-imagen">Agregar imagen</label>
          <input
            id="agregar-imagen"
            type="file"
            accept={TIPOS_IMAGEN.join(',')}
            multiple
            onChange={alElegir}
            disabled={subiendo}
          />
          {subiendo && <small className="campo__ayuda">Subiendo...</small>}
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}

import type { ChangeEvent, ReactNode } from 'react';

interface Props {
  id: string;
  texto: string; // lo que dice el botón
  accept: string;
  multiple?: boolean;
  deshabilitado?: boolean;
  icono?: ReactNode; // por defecto, el icono de imagen
  onElegir: (archivos: File[]) => void;
}

// Selector de archivos con el estilo de la plataforma. El <input type="file"> nativo no se puede
// estilizar bien (su texto "Sin archivos seleccionados" depende del navegador), así que lo dejamos
// oculto pero funcional (teclado y lectores de pantalla siguen funcionando) y mostramos un botón.
export default function BotonArchivos({ id, texto, accept, multiple, deshabilitado, onElegir, icono }: Props) {
  function alCambiar(e: ChangeEvent<HTMLInputElement>) {
    const archivos = Array.from(e.target.files ?? []);
    e.target.value = ''; // permite volver a elegir el mismo archivo
    if (archivos.length > 0) onElegir(archivos);
  }

  return (
    <span className="archivo">
      <input
        id={id}
        type="file"
        className="archivo__input"
        accept={accept}
        multiple={multiple}
        disabled={deshabilitado}
        onChange={alCambiar}
      />
      <label htmlFor={id} className="archivo__boton">
        {icono ?? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <path d="M21 15l-5-5L5 21" />
          </svg>
        )}
        {texto}
      </label>
    </span>
  );
}

import type { ReactNode } from 'react';

// Botón de "volver" con una flecha dibujada (no un carácter de texto) para que se vea
// igual en todos los navegadores. Se usa en el detalle del ticket y en el catálogo.
export default function BotonVolver({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="btn-volver" onClick={onClick}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      {children}
    </button>
  );
}

// Botón "Limpiar filtros": visible y con icono, igual en el panel, "Mis tickets" y el banco.
export default function BotonLimpiar({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="btn-limpiar" onClick={onClick}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
      Limpiar filtros
    </button>
  );
}

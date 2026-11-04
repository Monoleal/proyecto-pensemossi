import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  abierto: boolean;
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  ocupado?: boolean;
  children?: ReactNode; // contenido extra entre el mensaje y los botones
  confirmarDeshabilitado?: boolean;
  ancho?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}

// Ventana de confirmación reutilizable. Usa el elemento <dialog> del navegador, que ya
// trae lo difícil: bloquea el resto de la página, atrapa el foco y se cierra con Esc.
export default function DialogoConfirmacion({
  abierto,
  titulo,
  mensaje,
  textoConfirmar,
  ocupado = false,
  children,
  confirmarDeshabilitado = false,
  ancho = false,
  onConfirmar,
  onCancelar,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  // El estado de React ("abierto") manda; aquí lo reflejamos en el <dialog>
  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      className={`dialogo${ancho ? ' dialogo--ancho' : ''}`}
      onCancel={(e) => {
        e.preventDefault(); // Esc: dejamos que sea React quien lo cierre
        if (!ocupado) onCancelar();
      }}
      onClick={(e) => {
        // clic en el fondo oscuro (fuera del cuadro blanco)
        if (e.target === ref.current && !ocupado) onCancelar();
      }}
    >
      <div className="dialogo__contenido">
        <h2>{titulo}</h2>
        <p>{mensaje}</p>
        {children}
        <div className="dialogo__botones">
          <button type="button" className="btn-secundario" onClick={onCancelar} disabled={ocupado}>
            Cancelar
          </button>
          <button type="button" onClick={onConfirmar} disabled={ocupado || confirmarDeshabilitado}>
            {ocupado ? 'Procesando...' : textoConfirmar}
          </button>
        </div>
      </div>
    </dialog>
  );
}

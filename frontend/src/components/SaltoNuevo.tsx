import { useEffect, useState } from 'react';

interface Props {
  idEvento: number; // primer evento nuevo del historial
  cantidad: number;
}

// Etiqueta flotante "Nuevo": al pulsarla baja hasta el primer cambio nuevo del historial.
// Se oculta sola cuando ese cambio ya está a la vista.
export default function SaltoNuevo({ idEvento, cantidad }: Props) {
  const [oculto, setOculto] = useState(false);

  useEffect(() => {
    setOculto(false);
    const el = document.getElementById(`evento-${idEvento}`);
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observador = new IntersectionObserver(([entrada]) => {
      if (entrada.isIntersecting) setOculto(true);
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, [idEvento]);

  if (oculto) return null;

  function bajar() {
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById(`evento-${idEvento}`)
      ?.scrollIntoView({ behavior: sinMovimiento ? 'auto' : 'smooth', block: 'center' });
  }

  return (
    <button type="button" className="salto-nuevo" onClick={bajar}>
      <span aria-hidden="true">↓</span> {cantidad === 1 ? 'Nuevo' : `${cantidad} nuevos`}
    </button>
  );
}

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

interface Notificacion {
  id: number;
  mensaje: string;
}

interface NotificacionesValor {
  notificar: (mensaje: string) => void;
}

const NotificacionesContext = createContext<NotificacionesValor | null>(null);

const DURACION_MS = 4500;

// Vive por encima de las rutas (en main.tsx): así una notificación sigue visible
// aunque la página que la disparó ya haya navegado a otra pantalla.
export function NotificacionesProvider({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Notificacion[]>([]);
  const siguienteId = useRef(1);
  const temporizadores = useRef(new Map<number, number>());

  const cerrar = useCallback((id: number) => {
    window.clearTimeout(temporizadores.current.get(id));
    temporizadores.current.delete(id);
    setLista((l) => l.filter((n) => n.id !== id));
  }, []);

  const notificar = useCallback(
    (mensaje: string) => {
      const id = siguienteId.current++;
      setLista((l) => [...l, { id, mensaje }]);
      temporizadores.current.set(id, window.setTimeout(() => cerrar(id), DURACION_MS));
    },
    [cerrar]
  );

  // Al desmontar, limpiamos los temporizadores pendientes
  useEffect(() => {
    const t = temporizadores.current;
    return () => t.forEach((h) => window.clearTimeout(h));
  }, []);

  return (
    <NotificacionesContext.Provider value={{ notificar }}>
      {children}
      <div className="notificaciones" role="status" aria-live="polite">
        {lista.map((n) => (
          <div key={n.id} className="notificacion notificacion--exito">
            <span className="notificacion__icono" aria-hidden="true">✓</span>
            <span className="notificacion__texto">{n.mensaje}</span>
            <button className="notificacion__cerrar" onClick={() => cerrar(n.id)} aria-label="Cerrar notificación">
              ×
            </button>
          </div>
        ))}
      </div>
    </NotificacionesContext.Provider>
  );
}

export function useNotificaciones(): NotificacionesValor {
  const ctx = useContext(NotificacionesContext);
  if (!ctx) throw new Error('useNotificaciones debe usarse dentro de <NotificacionesProvider>');
  return ctx;
}

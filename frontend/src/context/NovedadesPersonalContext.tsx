import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { novedadesPersonal } from '../api/personal';

interface NovedadesValor {
  sinLeer: number; // cambios del Personal que el usuario aún no ha visto
  refrescar: () => Promise<void>;
}

const Contexto = createContext<NovedadesValor | null>(null);

const CADA_MS = 45_000;

// Consulta cada 45 s cuántos cambios del Personal hay sin ver (solo si la pestaña está visible)
// y también al volver a la pestaña. Alimenta el punto rojo de la cabecera.
export function NovedadesPersonalProvider({
  habilitado,
  children,
}: {
  habilitado: boolean;
  children: ReactNode;
}) {
  const [sinLeer, setSinLeer] = useState(0);

  const refrescar = useCallback(async () => {
    if (!habilitado) return;
    try {
      setSinLeer((await novedadesPersonal()).sin_leer);
    } catch {
      /* sin conexión o sin permiso: el punto rojo simplemente no se actualiza */
    }
  }, [habilitado]);

  useEffect(() => {
    if (!habilitado) {
      setSinLeer(0);
      return;
    }
    refrescar();
    const temporizador = window.setInterval(() => {
      if (document.visibilityState === 'visible') refrescar();
    }, CADA_MS);
    const alVolver = () => {
      if (document.visibilityState === 'visible') refrescar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.clearInterval(temporizador);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [habilitado, refrescar]);

  return <Contexto.Provider value={{ sinLeer, refrescar }}>{children}</Contexto.Provider>;
}

export function useNovedadesPersonal(): NovedadesValor {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useNovedadesPersonal debe usarse dentro de <NovedadesPersonalProvider>');
  return valor;
}

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Tema = 'claro' | 'oscuro';

const CLAVE = 'psi_tema';

interface TemaValor {
  tema: Tema;
  alternar: () => void;
}

const TemaContext = createContext<TemaValor | null>(null);

// Orden de preferencia: lo que la persona eligió antes > el tema de su sistema operativo > claro.
// (El mismo cálculo está en index.html para pintar bien desde el primer instante, sin parpadeo.)
function temaInicial(): Tema {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado === 'claro' || guardado === 'oscuro') return guardado;
  } catch {
    /* localStorage puede no estar disponible (modo privado, etc.) */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
}

export function TemaProvider({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Tema>(temaInicial);

  // El tema se aplica como atributo en <html>; el CSS cambia todas las variables de color según él
  useEffect(() => {
    document.documentElement.dataset.tema = tema;
  }, [tema]);

  const alternar = useCallback(() => {
    setTema((actual) => {
      const nuevo: Tema = actual === 'oscuro' ? 'claro' : 'oscuro';
      try {
        localStorage.setItem(CLAVE, nuevo);
      } catch {
        /* si no se puede guardar, el cambio sigue valiendo durante la sesión */
      }
      return nuevo;
    });
  }, []);

  return <TemaContext.Provider value={{ tema, alternar }}>{children}</TemaContext.Provider>;
}

export function useTema(): TemaValor {
  const ctx = useContext(TemaContext);
  if (!ctx) throw new Error('useTema debe usarse dentro de <TemaProvider>');
  return ctx;
}

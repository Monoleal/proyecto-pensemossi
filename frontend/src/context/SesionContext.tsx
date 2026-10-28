import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { guardarUsuarioId, obtenerUsuarioId } from '../api/cliente';
import { obtenerYo } from '../api/tickets';
import type { Perfil } from '../types/ticket';

interface ValorSesion {
  usuario: Perfil | null;
  cargando: boolean;
  iniciarComo: (id: string) => Promise<void>;
  salir: () => void;
}

// Un "contexto" permite que cualquier componente lea la sesión sin pasarla por props
const Contexto = createContext<ValorSesion | null>(null);

export function SesionProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(true);

  // Al abrir la app: si había un usuario guardado, lo recuperamos
  useEffect(() => {
    if (!obtenerUsuarioId()) {
      setCargando(false);
      return;
    }
    obtenerYo()
      .then(setUsuario)
      .catch(() => guardarUsuarioId(null))
      .finally(() => setCargando(false));
  }, []);

  const iniciarComo = useCallback(async (id: string) => {
    guardarUsuarioId(id);
    try {
      setUsuario(await obtenerYo());
    } catch (e) {
      guardarUsuarioId(null);
      throw e;
    }
  }, []);

  const salir = useCallback(() => {
    guardarUsuarioId(null);
    setUsuario(null);
  }, []);

  return (
    <Contexto.Provider value={{ usuario, cargando, iniciarComo, salir }}>
      {children}
    </Contexto.Provider>
  );
}

// Hook para usar la sesión desde cualquier componente
export function useSesion(): ValorSesion {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSesion debe usarse dentro de <SesionProvider>');
  return valor;
}

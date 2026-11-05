import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { listarNovedades } from '../api/tickets';
import type { Novedad } from '../types/ticket';
import { useSesion } from './SesionContext';

const CADA_MS = 45_000; // actualización automática mientras la pestaña está visible

interface ValorNovedades {
  porTicket: Map<number, Novedad>;
  totalMios: number; // tickets propios con novedades → globo de "Mis tickets"
  totalAsignados: number; // tickets que atiendo con novedades → globo del "Panel"
  refrescar: () => Promise<void>;
  quitar: (ticketId: number) => void; // quita el punto al instante (al abrir un ticket)
}

const Contexto = createContext<ValorNovedades | null>(null);

// Mantiene al día las novedades de la persona: al entrar, al volver a la pestaña y cada 45 s.
// Las pantallas (lista, panel, menú) solo leen de aquí; nadie más consulta al servidor.
export function NovedadesProvider({ children }: { children: ReactNode }) {
  const { usuario } = useSesion();
  const [lista, setLista] = useState<Novedad[]>([]);
  const version = useRef(0); // cambia al quitar un punto: descarta respuestas viejas que lo traerían de vuelta

  const refrescar = useCallback(async () => {
    if (!usuario) return;
    const miVersion = version.current;
    try {
      const nuevas = await listarNovedades();
      if (miVersion === version.current) setLista(nuevas);
    } catch {
      /* los avisos son un extra: si falla una consulta, se reintenta en la siguiente */
    }
  }, [usuario]);

  const quitar = useCallback((ticketId: number) => {
    version.current += 1;
    setLista((l) => l.filter((n) => n.ticket_id !== ticketId));
  }, []);

  useEffect(() => {
    if (!usuario) {
      setLista([]);
      return;
    }
    refrescar();
    const alVolver = () => document.visibilityState === 'visible' && refrescar();
    const reloj = setInterval(alVolver, CADA_MS);
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => {
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
    };
  }, [usuario, refrescar]);

  const valor = useMemo<ValorNovedades>(
    () => ({
      porTicket: new Map(lista.map((n) => [n.ticket_id, n])),
      totalMios: lista.filter((n) => n.como_solicitante).length,
      totalAsignados: lista.filter((n) => n.como_responsable).length,
      refrescar,
      quitar,
    }),
    [lista, refrescar, quitar]
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useNovedades(): ValorNovedades {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useNovedades debe usarse dentro de <NovedadesProvider>');
  return valor;
}

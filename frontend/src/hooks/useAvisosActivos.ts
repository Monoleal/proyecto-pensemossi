import { useCallback, useEffect, useState } from 'react';
import { listarAvisosActivos } from '../api/avisos';
import type { AvisoPublico } from '../types/aviso';

const CADA_MS = 60_000;

// Avisos vigentes. Se piden al abrir, cada minuto y al volver a la pestaña. Si falla la consulta,
// se conserva lo último que se vio: un aviso nunca debe estorbar el login ni mostrar errores.
export function useAvisosActivos(): AvisoPublico[] {
  const [avisos, setAvisos] = useState<AvisoPublico[]>([]);

  const cargar = useCallback(() => {
    listarAvisosActivos()
      .then(setAvisos)
      .catch(() => {});
  }, []);

  useEffect(() => {
    cargar();
    const intervalo = window.setInterval(cargar, CADA_MS);
    const alVolver = () => document.visibilityState === 'visible' && cargar();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [cargar]);

  return avisos;
}

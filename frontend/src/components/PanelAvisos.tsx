import { useState } from 'react';
import { useAvisosActivos } from '../hooks/useAvisosActivos';
import type { AvisoPublico } from '../types/aviso';
import { claveAviso, guardarOcultos, leerOcultos } from '../utils/avisos';
import TarjetaAviso from './TarjetaAviso';

interface Props {
  avisos: AvisoPublico[];
  titulo?: string; // encabezado sobre las tarjetas
  nota?: string; // texto de ayuda bajo el encabezado
  descartable?: boolean; // el usuario puede ocultar cada aviso (se recuerda en este navegador)
}

// Lista de avisos. Si no hay ninguno, NO dibuja nada (ni siquiera el contenedor).
export default function PanelAvisos({ avisos, titulo, nota, descartable = false }: Props) {
  const [ocultos, setOcultos] = useState<string[]>(leerOcultos);
  const visibles = descartable ? avisos.filter((a) => !ocultos.includes(claveAviso(a))) : avisos;
  if (visibles.length === 0) return null;

  function ocultar(a: AvisoPublico) {
    const nuevos = [...ocultos, claveAviso(a)];
    setOcultos(nuevos);
    guardarOcultos(nuevos);
  }

  return (
    <section className="avisos" aria-label={titulo ?? 'Avisos'} aria-live="polite">
      {titulo && <h2 className="avisos__titulo">{titulo}</h2>}
      {nota && <p className="avisos__nota">{nota}</p>}
      {visibles.map((a) => (
        <TarjetaAviso key={a.id} aviso={a} onCerrar={descartable ? () => ocultar(a) : undefined} />
      ))}
    </section>
  );
}

// Versión lista para usar: consulta los avisos vigentes y los muestra
export function AvisosActivos(props: Omit<Props, 'avisos'>) {
  const avisos = useAvisosActivos();
  return <PanelAvisos avisos={avisos} {...props} />;
}

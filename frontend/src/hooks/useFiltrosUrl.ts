import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

// Si el valor que viene de la URL no es uno de los permitidos, usamos el de por defecto
export function valido(crudo: string | null, permitidos: string[], porDefecto: string): string {
  return crudo !== null && permitidos.includes(crudo) ? crudo : porDefecto;
}

// Guarda los filtros en la URL (?q=...&estado=...) en vez de en el estado de React.
// Así, al abrir un ticket y volver, la lista queda como estaba, y el enlace se puede compartir.
// Lo usan el panel de administración y "Mis tickets".
export function useFiltrosUrl() {
  const [params, setParams] = useSearchParams();
  const consulta = params.get('q') ?? '';

  // El cuadro de búsqueda tiene su propio estado para que escribir sea fluido
  const [texto, setTexto] = useState(consulta);
  useEffect(() => setTexto(consulta), [consulta]); // por si cambia con "atrás" del navegador

  function cambiar(clave: string, valor: string, porDefecto: string) {
    setParams(
      (previos) => {
        const nuevos = new URLSearchParams(previos);
        if (!valor || valor === porDefecto) nuevos.delete(clave); // la URL solo guarda lo distinto
        else nuevos.set(clave, valor);
        return nuevos;
      },
      { replace: true }
    );
  }

  // Cambia varios filtros de una vez (dos llamadas seguidas a cambiar() se pisarían entre sí)
  function cambiarVarios(cambios: Record<string, [valor: string, porDefecto: string]>) {
    setParams(
      (previos) => {
        const nuevos = new URLSearchParams(previos);
        for (const [clave, [valor, porDefecto]] of Object.entries(cambios)) {
          if (!valor || valor === porDefecto) nuevos.delete(clave);
          else nuevos.set(clave, valor);
        }
        return nuevos;
      },
      { replace: true }
    );
  }

  function escribirTexto(valor: string) {
    setTexto(valor);
    cambiar('q', valor.trim(), '');
  }

  function limpiar(claves: string[]) {
    setParams(
      (previos) => {
        const nuevos = new URLSearchParams(previos);
        claves.forEach((c) => nuevos.delete(c));
        return nuevos;
      },
      { replace: true }
    );
  }

  return { params, consulta, texto, escribirTexto, cambiar, cambiarVarios, limpiar };
}

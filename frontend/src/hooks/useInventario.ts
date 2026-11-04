import { useCallback, useEffect, useState } from 'react';
import { listarEventos, listarInventario, obtenerEsquema, obtenerOpciones } from '../api/inventario';
import type { Ambito, EventoInv, OpcionesInv, RecursoDef, RecursoId } from '../types/inventario';
import { mensajeDe } from '../utils/formato';

// Carga lo que necesita una pantalla de inventario: esquema, listas para desplegables,
// las filas de cada recurso pedido y el historial. recargar() lo vuelve a pedir todo
// (se llama después de crear, editar, retirar o cargar un Excel).
export function useInventario<T extends Record<RecursoId, unknown[]>>(recursos: (keyof T & RecursoId)[], ambito: Ambito) {
  const [esquema, setEsquema] = useState<RecursoDef[]>([]);
  const [opciones, setOpciones] = useState<OpcionesInv>({ usuarios: [], licencias: [] });
  const [datos, setDatos] = useState<Partial<T>>({});
  const [eventos, setEventos] = useState<EventoInv[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const clave = recursos.join(',');

  const recargar = useCallback(async () => {
    try {
      const [esq, ops, evs, ...listas] = await Promise.all([
        obtenerEsquema(),
        obtenerOpciones(),
        listarEventos(ambito),
        ...clave.split(',').map((r) => listarInventario<unknown>(r as RecursoId)),
      ]);
      setEsquema(esq);
      setOpciones(ops);
      setEventos(evs);
      setDatos(Object.fromEntries(clave.split(',').map((r, i) => [r, listas[i]])) as Partial<T>);
      setError('');
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }, [clave, ambito]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const recurso = (id: RecursoId) => esquema.find((r) => r.id === id);
  return { esquema, recurso, opciones, datos, eventos, cargando, error, recargar };
}

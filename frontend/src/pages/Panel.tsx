import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { asignarTicket, listarTodos } from '../api/tickets';
import FiltrosPanel from '../components/FiltrosPanel';
import TarjetaTicket from '../components/TarjetaTicket';
import { useSesion } from '../context/SesionContext';
import type { EstadoTicket, Ticket } from '../types/ticket';
import { coincide } from '../utils/busqueda';
import { ETIQUETA_ESTADO, mensajeDe } from '../utils/formato';

const ESTADOS: EstadoTicket[] = ['creado', 'asignado', 'en_proceso', 'finalizado'];

// Si el valor que viene de la URL no es uno de los permitidos, usamos el de por defecto
function valido(crudo: string | null, permitidos: string[], porDefecto: string): string {
  return crudo !== null && permitidos.includes(crudo) ? crudo : porDefecto;
}

export default function Panel() {
  const { usuario } = useSesion();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState<number | null>(null); // ticket que se está aceptando
  const [error, setError] = useState('');

  // Los filtros viven en la URL (?q=...&tipo=...). Así, al abrir un ticket y volver,
  // el panel queda exactamente como estaba, y se puede compartir un enlace filtrado.
  const [params, setParams] = useSearchParams();
  const consulta = params.get('q') ?? '';
  const estado = valido(params.get('estado'), ['todos', ...ESTADOS], 'creado'); // arranca en lo pendiente
  const tipo = valido(params.get('tipo'), ['todos', 'administrativo', 'tecnico'], 'todos');
  const urgencia = valido(params.get('urgencia'), ['todas', 'alta', 'media', 'baja'], 'todas');
  const asignado = valido(params.get('asignado'), ['todos', 'mios', 'sin_asignar'], 'todos');

  // El cuadro de búsqueda tiene su propio estado para que escribir sea fluido
  const [texto, setTexto] = useState(consulta);
  useEffect(() => setTexto(consulta), [consulta]); // por si cambia con "atrás" del navegador

  function cambiarParam(clave: string, valor: string, porDefecto: string) {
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

  function escribirBusqueda(valor: string) {
    setTexto(valor);
    cambiarParam('q', valor.trim(), '');
  }

  function limpiarFiltros() {
    setParams(
      (previos) => {
        const nuevos = new URLSearchParams(previos);
        ['q', 'tipo', 'urgencia', 'asignado'].forEach((c) => nuevos.delete(c));
        return nuevos;
      },
      { replace: true }
    );
  }

  async function cargar() {
    try {
      setTickets(await listarTodos());
      setError('');
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  async function aceptar(id: number) {
    setOcupado(id);
    try {
      await asignarTicket(id);
    } catch (e) {
      setError(mensajeDe(e)); // p. ej. otro administrador lo aceptó primero
    } finally {
      await cargar();
      setOcupado(null);
    }
  }

  if (!usuario) return null;

  // 1) Filtros "generales" (todo menos el estado)
  const generales = tickets.filter(
    (t) =>
      coincide(t, consulta) &&
      (tipo === 'todos' || t.tipo === tipo) &&
      (urgencia === 'todas' || t.urgencia === urgencia) &&
      (asignado === 'todos' ||
        (asignado === 'mios' ? t.asignado_a === usuario.id : t.asignado_a === null))
  );
  // 2) Los contadores cuentan sobre lo ya filtrado; y el estado elegido afina la lista
  const contar = (e: EstadoTicket) => generales.filter((t) => t.estado === e).length;
  const visibles = estado === 'todos' ? generales : generales.filter((t) => t.estado === estado);

  const hayFiltros = Boolean(consulta) || tipo !== 'todos' || urgencia !== 'todas' || asignado !== 'todos';

  function mensajeVacio() {
    if (generales.length > 0) {
      return (
        <p className="estado">
          No hay tickets en este estado con esos filtros, pero hay {generales.length} en otros
          estados.{' '}
          <button className="enlace" onClick={() => cambiarParam('estado', 'todos', 'creado')}>
            Ver todos los estados
          </button>
        </p>
      );
    }
    return (
      <p className="estado">
        {hayFiltros ? 'Ningún ticket coincide con la búsqueda.' : 'No hay tickets en esta categoría.'}
      </p>
    );
  }

  return (
    <section>
      <h1>Panel de administración</h1>
      {error && <p className="error">{error}</p>}

      <FiltrosPanel
        texto={texto}
        tipo={tipo}
        urgencia={urgencia}
        asignado={asignado}
        hayFiltros={hayFiltros}
        onTexto={escribirBusqueda}
        onCambio={(clave, valor) =>
          cambiarParam(clave, valor, clave === 'urgencia' ? 'todas' : 'todos')
        }
        onLimpiar={limpiarFiltros}
      />

      <div className="contadores">
        <button
          className={estado === 'todos' ? 'contador activo' : 'contador'}
          onClick={() => cambiarParam('estado', 'todos', 'creado')}
        >
          <span className="contador__numero">{generales.length}</span>
          <span className="contador__etiqueta">Todos</span>
        </button>
        {ESTADOS.map((e) => (
          <button
            key={e}
            className={estado === e ? 'contador activo' : 'contador'}
            onClick={() => cambiarParam('estado', e, 'creado')}
          >
            <span className="contador__numero">{contar(e)}</span>
            <span className="contador__etiqueta">{ETIQUETA_ESTADO[e]}</span>
          </button>
        ))}
      </div>

      {!cargando && (
        <p className="resultados">
          Mostrando {visibles.length} de {tickets.length} tickets
        </p>
      )}

      {cargando ? (
        <p className="estado">Cargando tickets...</p>
      ) : visibles.length === 0 ? (
        mensajeVacio()
      ) : (
        <ul className="tarjetas">
          {visibles.map((t) => (
            <TarjetaTicket
              key={t.id}
              ticket={t}
              mostrarSolicitante
              acciones={
                t.estado === 'creado' && (
                  <button onClick={() => aceptar(t.id)} disabled={ocupado === t.id}>
                    {ocupado === t.id ? 'Aceptando...' : 'Aceptar ticket'}
                  </button>
                )
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}

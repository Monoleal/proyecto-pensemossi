import { useEffect, useState } from 'react';
import { asignarTicket, listarTodos } from '../api/tickets';
import FiltrosPanel from '../components/FiltrosPanel';
import TarjetaTicket from '../components/TarjetaTicket';
import { useSesion } from '../context/SesionContext';
import { useFiltrosUrl, valido } from '../hooks/useFiltrosUrl';
import type { EstadoTicket, Ticket } from '../types/ticket';
import { coincide } from '../utils/busqueda';
import { enMes, etiquetaMes, mesValido } from '../utils/fechas';
import { ETIQUETA_ESTADO, mensajeDe } from '../utils/formato';

const ESTADOS: EstadoTicket[] = ['creado', 'asignado', 'en_proceso', 'finalizado'];

export default function Panel() {
  const { usuario } = useSesion();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState<number | null>(null); // ticket que se está aceptando
  const [error, setError] = useState('');

  // Los filtros viven en la URL (ver hooks/useFiltrosUrl.ts)
  const { params, consulta, texto, escribirTexto, cambiar: cambiarParam, limpiar } = useFiltrosUrl();
  const estado = valido(params.get('estado'), ['todos', ...ESTADOS], 'creado'); // arranca en lo pendiente
  const tipo = valido(params.get('tipo'), ['todos', 'administrativo', 'tecnico'], 'todos');
  const urgencia = valido(params.get('urgencia'), ['todas', 'alta', 'media', 'baja'], 'todas');
  const asignado = valido(params.get('asignado'), ['todos', 'mios', 'sin_asignar'], 'todos');

  // Filtros por mes que llegan desde la pestaña Resumen: ?mes= (creados) y ?cierre= (finalizados)
  const mes = mesValido(params.get('mes')) ? params.get('mes') : null;
  const cierre = mesValido(params.get('cierre')) ? params.get('cierre') : null;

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
      (!mes || enMes(t.creado_en, mes)) &&
      (!cierre || enMes(t.finalizado_en, cierre)) &&
      (tipo === 'todos' || t.tipo === tipo) &&
      (urgencia === 'todas' || t.urgencia === urgencia) &&
      (asignado === 'todos' ||
        (asignado === 'mios' ? t.asignado_a === usuario.id : t.asignado_a === null))
  );
  // 2) Los contadores cuentan sobre lo ya filtrado; y el estado elegido afina la lista
  const contar = (e: EstadoTicket) => generales.filter((t) => t.estado === e).length;
  const visibles = estado === 'todos' ? generales : generales.filter((t) => t.estado === estado);

  const hayFiltros = Boolean(consulta) || Boolean(mes) || Boolean(cierre) || tipo !== 'todos' || urgencia !== 'todas' || asignado !== 'todos';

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
        onTexto={escribirTexto}
        onCambio={(clave, valor) =>
          cambiarParam(clave, valor, clave === 'urgencia' ? 'todas' : 'todos')
        }
        onLimpiar={() => limpiar(['q', 'tipo', 'urgencia', 'asignado', 'mes', 'cierre'])}
      />

      {(mes || cierre) && (
        <div className="chips">
          {mes && (
            <span className="chip">
              Creados en {etiquetaMes(mes)}
              <button aria-label="Quitar filtro de mes" onClick={() => limpiar(['mes'])}>×</button>
            </span>
          )}
          {cierre && (
            <span className="chip">
              Finalizados en {etiquetaMes(cierre)}
              <button aria-label="Quitar filtro de mes" onClick={() => limpiar(['cierre'])}>×</button>
            </span>
          )}
        </div>
      )}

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

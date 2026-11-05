import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { asignarTicket, listarTodos } from '../api/tickets';
import FiltrosPanel from '../components/FiltrosPanel';
import TarjetaTicket from '../components/TarjetaTicket';
import { useNotificaciones } from '../context/NotificacionesContext';
import { useNovedades } from '../context/NovedadesContext';
import { useSesion } from '../context/SesionContext';
import { useFiltrosUrl, valido } from '../hooks/useFiltrosUrl';
import { TIPOS_TICKET, type EstadoTicket, type Ticket } from '../types/ticket';
import { coincide } from '../utils/busqueda';
import { enMes, etiquetaMes, mesValido } from '../utils/fechas';
import { ETIQUETA_ESTADO, mensajeDe, numeroTicket } from '../utils/formato';
import { abiertoAlCierre, mesActual } from '../utils/resumen';

const ESTADOS: EstadoTicket[] = ['creado', 'asignado', 'en_proceso', 'finalizado'];

export default function Panel() {
  const { usuario } = useSesion();
  const navigate = useNavigate();
  const { notificar } = useNotificaciones();
  const { porTicket } = useNovedades();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState<number | null>(null); // ticket que se está aceptando
  const [error, setError] = useState('');

  // Los filtros viven en la URL (ver hooks/useFiltrosUrl.ts)
  const { params, consulta, texto, escribirTexto, cambiar: cambiarParam, cambiarVarios, limpiar } = useFiltrosUrl();
  const estado = valido(params.get('estado'), ['todos', ...ESTADOS], 'creado'); // arranca en lo pendiente
  const tipo = valido(params.get('tipo'), ['todos', ...TIPOS_TICKET], 'todos');
  const urgencia = valido(params.get('urgencia'), ['todas', 'alta', 'media', 'baja'], 'todas');
  const asignado = valido(params.get('asignado'), ['todos', 'mios', 'sin_asignar'], 'todos');

  // Filtros por mes que llegan desde la pestaña Resumen: ?mes= (creados) y ?cierre= (finalizados)
  const mes = mesValido(params.get('mes')) ? params.get('mes') : null;
  const cierre = mesValido(params.get('cierre')) ? params.get('cierre') : null;
  const abiertos = mesValido(params.get('abiertos')) ? params.get('abiertos') : null; // abiertos al cierre de ese mes

  // Al cambiar de módulo (Todos, Asignado, En proceso, Finalizado) se muestran primero mis tickets:
  // para ver los de los demás basta con pasar el filtro "Responsable" a Todos. "Creado" son tickets
  // sin responsable, así que ahí se vuelve a "Todos" (con "Asignados a mí" saldría vacío).
  function elegirEstado(nuevo: string) {
    cambiarVarios({
      estado: [nuevo, 'creado'],
      asignado: [nuevo === 'creado' ? 'todos' : 'mios', 'todos'],
    });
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
      // Al aceptarlo pasamos directo a su detalle, donde está el siguiente paso (comenzar a trabajar)
      notificar(`${numeroTicket(id)} aceptado: ahora es tuyo`);
      navigate(`/tickets/${id}`);
    } catch (e) {
      setError(mensajeDe(e)); // p. ej. otro administrador lo aceptó primero
      await cargar(); // se queda en el panel y la lista se actualiza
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
      (!abiertos || abiertoAlCierre(t, abiertos)) &&
      (tipo === 'todos' || t.tipo === tipo) &&
      (urgencia === 'todas' || t.urgencia === urgencia) &&
      (asignado === 'todos' ||
        (asignado === 'mios' ? t.asignado_a === usuario.id : t.asignado_a === null))
  );
  // 2) Los contadores cuentan sobre lo ya filtrado; y el estado elegido afina la lista
  const contar = (e: EstadoTicket) => generales.filter((t) => t.estado === e).length;
  const visibles = estado === 'todos' ? generales : generales.filter((t) => t.estado === estado);

  const hayFiltros = Boolean(consulta) || Boolean(mes) || Boolean(cierre) || Boolean(abiertos) || tipo !== 'todos' || urgencia !== 'todas' || asignado !== 'todos';

  function mensajeVacio() {
    if (generales.length > 0) {
      return (
        <p className="estado">
          No hay tickets en este estado con esos filtros, pero hay {generales.length} en otros
          estados.
          <span className="estado__accion">
            <button type="button" className="btn-limpiar" onClick={() => cambiarParam('estado', 'todos', 'creado')}>
              Ver todos los estados
            </button>
          </span>
        </p>
      );
    }
    return (
      <p className="estado">
        {hayFiltros ? 'Ningún ticket coincide con la búsqueda.' : 'No hay tickets en esta categoría.'}
      </p>
    );
  }

  // ¿Hay tickets míos con novedades en este estado? (el panel abre en "Creado": así no se escapan los de otros estados)
  const hayNovedadEn = (e?: EstadoTicket) =>
    tickets.some((t) => (!e || t.estado === e) && porTicket.get(t.id)?.como_responsable);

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
        onLimpiar={() => limpiar(['q', 'tipo', 'urgencia', 'asignado', 'mes', 'cierre', 'abiertos'])}
      />

      {(mes || cierre || abiertos) && (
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
          {abiertos && (
            <span className="chip">
              {abiertos === mesActual() ? 'Abiertos ahora' : `Abiertos al cierre de ${etiquetaMes(abiertos)}`}
              <button aria-label="Quitar filtro de abiertos" onClick={() => limpiar(['abiertos'])}>×</button>
            </span>
          )}
        </div>
      )}

      <div className="contadores">
        <button
          className={estado === 'todos' ? 'contador activo' : 'contador'}
          onClick={() => elegirEstado('todos')}
        >
          {hayNovedadEn() && <span className="punto-novedad punto-novedad--contador" role="img" aria-label="Con novedades" />}
          <span className="contador__numero">{generales.length}</span>
          <span className="contador__etiqueta">Todos</span>
        </button>
        {ESTADOS.map((e) => (
          <button
            key={e}
            className={estado === e ? 'contador activo' : 'contador'}
            onClick={() => elegirEstado(e)}
          >
            {hayNovedadEn(e) && <span className="punto-novedad punto-novedad--contador" role="img" aria-label="Con novedades" />}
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
              novedad={porTicket.get(t.id)?.como_responsable ? porTicket.get(t.id) : undefined}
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

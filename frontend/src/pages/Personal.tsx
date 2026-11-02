import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  exportarExcel,
  listarCambiosPersonal,
  listarEmpleados,
  marcarCambiosVistos,
  reactivarEmpleado,
  retirarEmpleado,
} from '../api/personal';
import DialogoConfirmacion from '../components/DialogoConfirmacion';
import DialogoEmpleado from '../components/DialogoEmpleado';
import GrupoOpciones from '../components/GrupoOpciones';
import PanelCambiosPersonal from '../components/PanelCambiosPersonal';
import { useNotificaciones } from '../context/NotificacionesContext';
import { useNovedadesPersonal } from '../context/NovedadesPersonalContext';
import { useSesion } from '../context/SesionContext';
import { useFiltrosUrl, valido } from '../hooks/useFiltrosUrl';
import type { CambioPersonal, Empleado } from '../types/personal';
import { mensajeDe } from '../utils/formato';
import { coincideEmpleado, formatoDia, tienePermiso } from '../utils/personal';
import '../styles-personal.css';

const SEGUNDOS_PARA_MARCAR = 8; // tiempo mirando el panel antes de darlo por visto

export default function Personal() {
  const { usuario } = useSesion();
  const { notificar } = useNotificaciones();
  const { sinLeer, refrescar } = useNovedadesPersonal();
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [cambios, setCambios] = useState<CambioPersonal[]>([]);
  const [vistoHasta, setVistoHasta] = useState(() => new Date().toISOString());
  const [cargando, setCargando] = useState(true);
  const [marcando, setMarcando] = useState(false);
  const [error, setError] = useState('');

  // Agregar / editar (null = cerrado; { empleado: null } = agregar) y retirar / reactivar
  const [formulario, setFormulario] = useState<{ empleado: Empleado | null } | null>(null);
  const [cambioEstado, setCambioEstado] = useState<{ empleado: Empleado; activar: boolean } | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [exportando, setExportando] = useState(false);

  // Los filtros viven en la URL, como en el resto de la plataforma
  const { params, consulta, texto, escribirTexto, cambiar, limpiar } = useFiltrosUrl();
  const estado = valido(params.get('estado'), ['activos', 'retirados', 'todos'], 'activos') as
    | 'activos'
    | 'retirados'
    | 'todos';

  const cargar = useCallback(async () => {
    try {
      const [lista, registro] = await Promise.all([listarEmpleados(), listarCambiosPersonal()]);
      setEmpleados(lista);
      setCambios(registro.cambios);
      setVistoHasta(registro.visto_hasta);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Si llegan cambios nuevos mientras la pantalla está abierta, se recarga todo
  const previo = useRef(sinLeer);
  useEffect(() => {
    if (sinLeer > previo.current) cargar();
    previo.current = sinLeer;
  }, [sinLeer, cargar]);

  async function marcarVistos() {
    setMarcando(true);
    try {
      await marcarCambiosVistos();
      await refrescar();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setMarcando(false);
    }
  }

  // Tras unos segundos con el panel abierto, lo nuevo se da por visto (el resaltado se
  // mantiene hasta recargar para que alcance a notarse qué cambió).
  useEffect(() => {
    if (cargando || sinLeer === 0) return;
    const t = window.setTimeout(() => {
      marcarCambiosVistos().then(refrescar).catch(() => undefined);
    }, SEGUNDOS_PARA_MARCAR * 1000);
    return () => window.clearTimeout(t);
  }, [cargando, sinLeer, refrescar]);

  // ---------- Agregar / editar ----------
  function alGuardar(e: Empleado, modo: 'agregar' | 'editar') {
    setFormulario(null);
    setError('');
    notificar(modo === 'agregar' ? `Se agregó a ${e.nombre}` : `Se guardaron los cambios de ${e.nombre}`);
    cargar();
  }

  function alFallar(mensaje: string) {
    setFormulario(null);
    setError(mensaje);
    cargar(); // se recargan los datos para que lo siguiente se haga sobre lo vigente
  }

  // ---------- Retirar / reactivar ----------
  async function confirmarEstado() {
    if (!cambioEstado) return;
    const { empleado, activar } = cambioEstado;
    setProcesando(true);
    try {
      await (activar ? reactivarEmpleado : retirarEmpleado)(empleado.id, empleado.actualizado_en);
      setError('');
      notificar(activar ? `Se reactivó a ${empleado.nombre}` : `Se retiró a ${empleado.nombre}`);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCambioEstado(null);
      setProcesando(false);
      cargar();
    }
  }

  // ---------- Exportar ----------
  async function exportar(todo: boolean) {
    setExportando(true);
    setError('');
    try {
      const { blob, nombre } = await exportarExcel(todo ? 'todos' : estado, todo ? '' : consulta);
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombre;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      notificar(`Se descargó ${nombre}`);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setExportando(false);
    }
  }

  if (!usuario) return null;

  const puedeEditar = tienePermiso(usuario, 'personal_editar');
  const puedeCargar = tienePermiso(usuario, 'personal_cargar');
  const puedeExportar = tienePermiso(usuario, 'personal_exportar');
  const activos = empleados.filter((e) => e.activo).length;
  const retirados = empleados.length - activos;
  const visibles = empleados.filter(
    (e) =>
      (estado === 'todos' || (estado === 'activos' ? e.activo : !e.activo)) &&
      coincideEmpleado(e, consulta)
  );

  return (
    <section className="personal">
      <div className="personal__cabecera">
        <h1>Personal</h1>
        {(puedeEditar || puedeCargar) && (
          <div className="personal__acciones">
            {puedeEditar && (
              <button type="button" onClick={() => setFormulario({ empleado: null })}>
                Agregar persona
              </button>
            )}
            {puedeCargar && (
              <Link to="/personal/carga" className="boton-enlace">
                Cargar Excel
              </Link>
            )}
          </div>
        )}
      </div>
      {error && <p className="error">{error}</p>}

      <div className="personal__rejilla">
        <div className="personal__principal">
          <div className="filtros">
            <input
              type="search"
              className="filtros__buscar"
              placeholder="Buscar por nombre, ODS, contrato, correo..."
              value={texto}
              onChange={(e) => escribirTexto(e.target.value)}
              aria-label="Buscar en el personal"
            />
            <GrupoOpciones
              etiqueta="Estado"
              valor={estado}
              onCambio={(v) => cambiar('estado', v, 'activos')}
              opciones={[
                { valor: 'activos', etiqueta: `Activos (${activos})` },
                { valor: 'retirados', etiqueta: `Retirados (${retirados})` },
                { valor: 'todos', etiqueta: 'Todos' },
              ]}
            />
            {(consulta || estado !== 'activos') && (
              <button type="button" className="btn-secundario" onClick={() => limpiar(['q', 'estado'])}>
                Limpiar filtros
              </button>
            )}
          </div>

          {cargando ? (
            <p className="estado">Cargando personal...</p>
          ) : empleados.length === 0 ? (
            <p className="estado">
              Aún no hay personal cargado.
              {puedeCargar && ' Usa «Cargar Excel» para empezar'}
              {puedeCargar && puedeEditar && ' o «Agregar persona» para crear el primer registro'}
              {puedeCargar && '.'}
            </p>
          ) : visibles.length === 0 ? (
            <p className="estado">Ninguna persona coincide con la búsqueda.</p>
          ) : (
            <>
              <div className="personal__barra">
                <p className="resultados">
                  Mostrando {visibles.length} de {empleados.length} personas
                </p>
                {puedeExportar && (
                  <div className="personal__exportar">
                    <button
                      type="button"
                      className="btn-secundario boton-chico"
                      onClick={() => exportar(false)}
                      disabled={exportando}
                      title="Exporta lo que ves ahora: el estado y la búsqueda elegidos"
                    >
                      {exportando ? 'Exportando...' : 'Exportar a Excel'}
                    </button>
                    <button
                      type="button"
                      className="btn-secundario boton-chico"
                      onClick={() => exportar(true)}
                      disabled={exportando}
                      title="Todas las personas, activas y retiradas"
                    >
                      Exportar todo
                    </button>
                  </div>
                )}
              </div>
              <div className="tabla-contenedor">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Nombre</th>
                      <th>ODS</th>
                      <th>Contrato</th>
                      <th>Fecha de ingreso</th>
                      <th>Correo</th>
                      {puedeEditar && <th>Acciones</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.map((e) => (
                      <tr key={e.id} className={e.activo ? undefined : 'tabla__retirado'}>
                        <td>
                          {e.nombre}
                          {!e.activo && <span className="etiqueta-retirado">Retirado</span>}
                        </td>
                        <td>{e.ods ?? '—'}</td>
                        <td>{e.contrato ?? '—'}</td>
                        <td>{formatoDia(e.fecha_ingreso)}</td>
                        <td>{e.correo}</td>
                        {puedeEditar && (
                          <td>
                            <div className="tabla__acciones">
                              {e.activo ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn-secundario boton-chico"
                                    onClick={() => setFormulario({ empleado: e })}
                                    aria-label={`Editar a ${e.nombre}`}
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-secundario boton-chico"
                                    onClick={() => setCambioEstado({ empleado: e, activar: false })}
                                    aria-label={`Retirar a ${e.nombre}`}
                                  >
                                    Retirar
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="btn-secundario boton-chico"
                                  onClick={() => setCambioEstado({ empleado: e, activar: true })}
                                  aria-label={`Reactivar a ${e.nombre}`}
                                >
                                  Reactivar
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <PanelCambiosPersonal
          cambios={cambios}
          vistoHasta={vistoHasta}
          usuarioId={usuario.id}
          sinLeer={sinLeer}
          ocupado={marcando}
          onMarcarVistos={marcarVistos}
        />
      </div>

      <DialogoEmpleado
        abierto={formulario !== null}
        empleado={formulario?.empleado ?? null}
        onCerrar={() => setFormulario(null)}
        onGuardado={alGuardar}
        onFallo={alFallar}
      />

      <DialogoConfirmacion
        abierto={cambioEstado !== null}
        titulo={cambioEstado?.activar ? '¿Reactivar a esta persona?' : '¿Retirar a esta persona?'}
        mensaje={
          cambioEstado
            ? cambioEstado.activar
              ? `${cambioEstado.empleado.nombre} volverá a aparecer entre las personas activas. Los demás usuarios verán el cambio en el panel «Cambios recientes».`
              : `${cambioEstado.empleado.nombre} dejará de aparecer entre las personas activas (sus datos se conservan y se puede reactivar). Los demás usuarios verán el cambio en el panel «Cambios recientes».`
            : ''
        }
        textoConfirmar={cambioEstado?.activar ? 'Reactivar' : 'Retirar'}
        ocupado={procesando}
        onConfirmar={confirmarEstado}
        onCancelar={() => setCambioEstado(null)}
      />
    </section>
  );
}

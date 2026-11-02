import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { listarCambiosPersonal, listarEmpleados, marcarCambiosVistos } from '../api/personal';
import GrupoOpciones from '../components/GrupoOpciones';
import PanelCambiosPersonal from '../components/PanelCambiosPersonal';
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
  const { sinLeer, refrescar } = useNovedadesPersonal();
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [cambios, setCambios] = useState<CambioPersonal[]>([]);
  const [vistoHasta, setVistoHasta] = useState(() => new Date().toISOString());
  const [cargando, setCargando] = useState(true);
  const [marcando, setMarcando] = useState(false);
  const [error, setError] = useState('');

  // Los filtros viven en la URL, como en el resto de la plataforma
  const { params, consulta, texto, escribirTexto, cambiar, limpiar } = useFiltrosUrl();
  const estado = valido(params.get('estado'), ['activos', 'retirados', 'todos'], 'activos');

  const cargar = useCallback(async () => {
    try {
      const [lista, registro] = await Promise.all([listarEmpleados(), listarCambiosPersonal()]);
      setEmpleados(lista);
      setCambios(registro.cambios);
      setVistoHasta(registro.visto_hasta);
      setError('');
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

  if (!usuario) return null;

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
        {tienePermiso(usuario, 'personal_cargar') && (
          <Link to="/personal/carga" className="boton-enlace">
            Cargar Excel
          </Link>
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
              {tienePermiso(usuario, 'personal_cargar') && ' Usa «Cargar Excel» para empezar.'}
            </p>
          ) : visibles.length === 0 ? (
            <p className="estado">Ninguna persona coincide con la búsqueda.</p>
          ) : (
            <>
              <p className="resultados">
                Mostrando {visibles.length} de {empleados.length} personas
              </p>
              <div className="tabla-contenedor">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Nombre</th>
                      <th>ODS</th>
                      <th>Contrato</th>
                      <th>Fecha de ingreso</th>
                      <th>Correo</th>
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
    </section>
  );
}

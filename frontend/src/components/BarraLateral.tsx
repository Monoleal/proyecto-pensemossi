import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { menuParaRol } from '../config/navegacion';
import { useNovedades } from '../context/NovedadesContext';
import { useSesion } from '../context/SesionContext';
import BotonTema from './BotonTema';
import DialogoConfirmacion from './DialogoConfirmacion';
import IconoCatalogo from './IconosCatalogo';

interface Props {
  contraida: boolean;
  abiertaMovil: boolean;
  alContraer: () => void;
  alCerrarMovil: () => void;
}

const CLAVE_MODULOS = 'psi-menu-modulos-plegados';

function leerPlegados(): string[] {
  try {
    const valor = JSON.parse(localStorage.getItem(CLAVE_MODULOS) ?? '[]');
    return Array.isArray(valor) ? valor.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

// Barra lateral: módulos y opciones salen de config/navegacion.ts (filtradas por rol).
export default function BarraLateral({ contraida, abiertaMovil, alContraer, alCerrarMovil }: Props) {
  const { usuario, salir } = useSesion();
  const navigate = useNavigate();
  const { totalMios, totalAsignados } = useNovedades();
  const [plegados, setPlegados] = useState<string[]>(leerPlegados); // ids de módulos escondidos
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  if (!usuario) return null;

  function alternarModulo(id: string) {
    setPlegados((actual) => {
      const nuevo = actual.includes(id) ? actual.filter((m) => m !== id) : [...actual, id];
      try {
        localStorage.setItem(CLAVE_MODULOS, JSON.stringify(nuevo));
      } catch {
        /* sin almacenamiento: solo vale para esta sesión */
      }
      return nuevo;
    });
  }
  const modulos = menuParaRol(usuario.rol);
  const nombre = usuario.nombre ?? usuario.correo;
  const inicial = nombre.trim().charAt(0).toUpperCase();

  return (
    <aside
      id="barra-lateral"
      className={`barra${contraida ? ' barra--contraida' : ''}${abiertaMovil ? ' barra--abierta' : ''}`}
      aria-label="Navegación principal"
    >
      <div className="barra__marca">
        <img src="/logo-psi-claro.png" alt="Pensemos SI" className="barra__logo" />
        <img src="/icono-psi.png" alt="" className="barra__icono" aria-hidden="true" />
      </div>

      <nav className="barra__nav">
        {modulos.map((modulo) => {
          // Con la barra contraída (solo iconos) no se pliega nada: si no, no habría cómo navegar
          const plegado = plegados.includes(modulo.id) && !contraida;
          const idLista = `modulo-${modulo.id}`;
          return (
            <div key={modulo.id} className="barra__modulo">
              <button
                type="button"
                className="barra__modulo-titulo"
                onClick={() => alternarModulo(modulo.id)}
                aria-expanded={!plegado}
                aria-controls={idLista}
                title={plegado ? `Mostrar ${modulo.etiqueta}` : `Ocultar ${modulo.etiqueta}`}
              >
                <IconoCatalogo nombre={modulo.icono} tamano={18} />
                <span>{modulo.etiqueta}</span>
                <svg className="barra__flecha" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
              <div id={idLista} hidden={plegado}>
                {modulo.secciones.map((seccion) => (
                  <div key={seccion.titulo} className="barra__seccion">
                    {seccion.titulo !== modulo.etiqueta && <p className="barra__seccion-titulo">{seccion.titulo}</p>}
                    <ul>
                      {seccion.opciones.map((op) => (
                        <li key={op.ruta}>
                          {op.proximamente ? (
                            <span className="barra__enlace barra__enlace--pronto" title={`${op.nombreCompleto ?? op.etiqueta} (próximamente)`} aria-disabled="true">
                              <IconoCatalogo nombre={op.icono} tamano={20} />
                              <span className="barra__texto">{op.etiqueta}</span>
                              <em className="barra__pronto">Pronto</em>
                            </span>
                          ) : (
                            <NavLink to={op.ruta} className="barra__enlace" title={op.nombreCompleto ?? op.etiqueta} onClick={alCerrarMovil}>
                              <IconoCatalogo nombre={op.icono} tamano={20} />
                              <span className="barra__texto">{op.etiqueta}</span>
                              {(() => {
                                const n = op.novedades === 'mios' ? totalMios : op.novedades === 'asignados' ? totalAsignados : 0;
                                return n > 0 ? (
                                  <span className="barra__insignia" role="status" aria-label={`${n} ${n === 1 ? 'ticket con novedades' : 'tickets con novedades'}`}>
                                    {n > 9 ? '9+' : n}
                                  </span>
                                ) : null;
                              })()}
                            </NavLink>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="barra__pie">
        <div className="barra__usuario" title={nombre}>
          <span className="barra__avatar" aria-hidden="true">{inicial}</span>
          <span className="barra__datos">
            <strong>{nombre}</strong>
            <small>{usuario.rol}</small>
          </span>
        </div>
        <div className="barra__acciones">
          <BotonTema />
          <button
            className="btn-secundario barra__boton barra__salir"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            onClick={() => setConfirmarSalida(true)}
          >
            <IconoCatalogo nombre="salir" tamano={18} />
          </button>
          <button
            className="btn-secundario barra__boton barra__contraer"
            onClick={alContraer}
            title={contraida ? 'Expandir menú' : 'Contraer menú'}
            aria-label={contraida ? 'Expandir menú' : 'Contraer menú'}
            aria-expanded={!contraida}
            aria-controls="barra-lateral"
          >
            <IconoCatalogo nombre="chevron-izq" tamano={18} />
          </button>
        </div>
      </div>
      <DialogoConfirmacion
        abierto={confirmarSalida}
        titulo="¿Cerrar sesión?"
        mensaje="Saldrás de la plataforma y tendrás que ingresar de nuevo para continuar."
        textoConfirmar="Sí, salir"
        onConfirmar={() => {
          setConfirmarSalida(false);
          salir();
          navigate('/', { replace: true });
        }}
        onCancelar={() => setConfirmarSalida(false)}
      />
    </aside>
  );
}

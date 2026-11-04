import { NavLink, useNavigate } from 'react-router-dom';
import { menuParaRol } from '../config/navegacion';
import { useSesion } from '../context/SesionContext';
import BotonTema from './BotonTema';
import IconoCatalogo from './IconosCatalogo';

interface Props {
  contraida: boolean;
  abiertaMovil: boolean;
  alContraer: () => void;
  alCerrarMovil: () => void;
}

// Barra lateral: módulos y opciones salen de config/navegacion.ts (filtradas por rol).
export default function BarraLateral({ contraida, abiertaMovil, alContraer, alCerrarMovil }: Props) {
  const { usuario, salir } = useSesion();
  const navigate = useNavigate();
  if (!usuario) return null;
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
        <span className="barra__app">Tickets PSI</span>
      </div>

      <nav className="barra__nav">
        {modulos.map((modulo) => (
          <div key={modulo.id} className="barra__modulo">
            <div className="barra__modulo-titulo" title={modulo.etiqueta}>
              <IconoCatalogo nombre={modulo.icono} tamano={18} />
              <span>{modulo.etiqueta}</span>
            </div>
            {modulo.secciones.map((seccion) => (
              <div key={seccion.titulo} className="barra__seccion">
                <p className="barra__seccion-titulo">{seccion.titulo}</p>
                <ul>
                  {seccion.opciones.map((op) => (
                    <li key={op.ruta}>
                      {op.proximamente ? (
                        <span className="barra__enlace barra__enlace--pronto" title={`${op.etiqueta} (próximamente)`} aria-disabled="true">
                          <IconoCatalogo nombre={op.icono} tamano={20} />
                          <span className="barra__texto">{op.etiqueta}</span>
                          <em className="barra__pronto">Pronto</em>
                        </span>
                      ) : (
                        <NavLink to={op.ruta} className="barra__enlace" title={op.etiqueta} onClick={alCerrarMovil}>
                          <IconoCatalogo nombre={op.icono} tamano={20} />
                          <span className="barra__texto">{op.etiqueta}</span>
                        </NavLink>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ))}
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
            className="btn-secundario barra__boton"
            title="Salir"
            aria-label="Salir"
            onClick={() => {
              salir();
              navigate('/', { replace: true });
            }}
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
    </aside>
  );
}

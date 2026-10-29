import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import BotonTema from './BotonTema';
import Logo from './Logo';
import { useSesion } from '../context/SesionContext';

// Marco común de todas las páginas: cabecera con navegación + contenido (<Outlet />)
export default function Layout() {
  const { usuario, salir } = useSesion();
  const navigate = useNavigate();
  if (!usuario) return null;

  return (
    <div className="marco">
      <header className="cabecera">
        <Link to="/" className="cabecera__titulo">
          <Logo alt="Pensemos SI" className="cabecera__logo" />
          <span className="cabecera__app">Tickets PSI</span>
        </Link>
        <nav className="cabecera__nav">
          {usuario.rol === 'administracion' && <NavLink to="/panel">Panel</NavLink>}
          {usuario.rol === 'administracion' && <NavLink to="/resumen">Resumen</NavLink>}
          <NavLink to="/mis-tickets">Mis tickets</NavLink>
          <NavLink to="/nuevo-ticket">Nuevo ticket</NavLink>
        </nav>
        <div className="cabecera__usuario">
          <span>{usuario.nombre ?? usuario.correo}</span>
          <small>{usuario.rol}</small>
          <BotonTema />
          <button
            className="btn-secundario"
            onClick={() => {
              salir();
              navigate('/', { replace: true });
            }}
          >
            Salir
          </button>
        </div>
      </header>
      <main className="contenido">
        <Outlet />
      </main>
    </div>
  );
}

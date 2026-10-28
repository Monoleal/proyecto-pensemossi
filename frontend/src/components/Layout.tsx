import { NavLink, Outlet } from 'react-router-dom';
import { useSesion } from '../context/SesionContext';

// Marco común de todas las páginas: cabecera con navegación + contenido (<Outlet />)
export default function Layout() {
  const { usuario, salir } = useSesion();
  if (!usuario) return null;

  return (
    <div className="marco">
      <header className="cabecera">
        <strong className="cabecera__titulo">Tickets PSI</strong>
        <nav className="cabecera__nav">
          {usuario.rol === 'administracion' && <NavLink to="/panel">Panel</NavLink>}
          <NavLink to="/mis-tickets">Mis tickets</NavLink>
          <NavLink to="/nuevo-ticket">Nuevo ticket</NavLink>
        </nav>
        <div className="cabecera__usuario">
          <span>{usuario.nombre ?? usuario.correo}</span>
          <small>{usuario.rol}</small>
          <button className="btn-secundario" onClick={salir}>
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

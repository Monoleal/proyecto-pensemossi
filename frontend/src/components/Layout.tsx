import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import BarraLateral from './BarraLateral';
import IconoCatalogo from './IconosCatalogo';
import Logo from './Logo';
import { AvisosActivos } from './PanelAvisos';
import { useSesion } from '../context/SesionContext';

const CLAVE = 'psi-menu-contraido';

function leerContraida(): boolean {
  try {
    return localStorage.getItem(CLAVE) === '1';
  } catch {
    return false; // sin almacenamiento disponible: menú expandido
  }
}

// Marco común: barra lateral + contenido (<Outlet />). En celular la barra es un cajón que se abre con el botón de menú.
export default function Layout() {
  const { usuario } = useSesion();
  const [contraida, setContraida] = useState(leerContraida);
  const [abiertaMovil, setAbiertaMovil] = useState(false);
  const ubicacion = useLocation();
  const ancho = ubicacion.pathname.startsWith('/inventario'); // tablas y tableros necesitan más espacio

  // Al navegar, se cierra el cajón del celular
  useEffect(() => setAbiertaMovil(false), [ubicacion.pathname]);

  // Esc cierra el cajón
  useEffect(() => {
    if (!abiertaMovil) return;
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && setAbiertaMovil(false);
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [abiertaMovil]);

  if (!usuario) return null;

  const alternarContraida = () =>
    setContraida((v) => {
      try {
        localStorage.setItem(CLAVE, v ? '0' : '1');
      } catch {
        /* sin almacenamiento: solo vale para esta sesión */
      }
      return !v;
    });

  return (
    <div className={`app${contraida ? ' app--contraida' : ''}`}>
      <BarraLateral
        contraida={contraida}
        abiertaMovil={abiertaMovil}
        alContraer={alternarContraida}
        alCerrarMovil={() => setAbiertaMovil(false)}
      />
      {abiertaMovil && <div className="app__velo" onClick={() => setAbiertaMovil(false)} aria-hidden="true" />}
      <div className="app__columna">
        <header className="barra-movil">
          <button
            className="btn-secundario barra__boton"
            onClick={() => setAbiertaMovil(true)}
            aria-label="Abrir menú"
            aria-expanded={abiertaMovil}
            aria-controls="barra-lateral"
          >
            <IconoCatalogo nombre="menu" tamano={20} />
          </button>
          <Logo alt="Pensemos SI" className="barra-movil__logo" />
        </header>
        <main className={`contenido${ancho ? ' contenido--ancho' : ''}`}>
          {/* Avisos de administración; en "Nuevo ticket" se muestran dentro de la página */}
          {ubicacion.pathname !== '/nuevo-ticket' && <AvisosActivos descartable />}
          <Outlet />
        </main>
      </div>
    </div>
  );
}

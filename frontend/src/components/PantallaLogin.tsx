import BotonTema from './BotonTema';
import Logo from './Logo';
import UsuariosPrueba from './UsuariosPrueba';

// Pantalla de inicio de sesión. El botón de Microsoft queda desactivado hasta conectar Azure:
// cuando llegue ese momento solo hay que pasarle un onClick (y quitar "disabled" y la marca "Pronto").
// Los usuarios de prueba viven en <UsuariosPrueba />; para retirarlos basta borrar ese
// archivo y la línea que lo usa aquí abajo.
export default function PantallaLogin() {
  return (
    <main className="login">
      <div className="login__tema">
        <BotonTema />
      </div>
      <Logo alt="Pensemos SI · soluciones de industria" className="login__logo" />
      <h1>Bienvenido</h1>

      <div className="login__microsoft">
        <button type="button" className="btn-microsoft" disabled aria-describedby="login-pronto">
          <svg className="btn-microsoft__logo" viewBox="0 0 21 21" aria-hidden="true">
            <rect x="1" y="1" width="9" height="9" fill="#f25022" />
            <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
            <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
            <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
          </svg>
          Iniciar sesión con Microsoft
        </button>
        <span id="login-pronto" className="login__pronto">Pronto</span>
      </div>

      <UsuariosPrueba />
    </main>
  );
}

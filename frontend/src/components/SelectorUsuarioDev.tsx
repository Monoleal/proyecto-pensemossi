import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BotonTema from './BotonTema';
import Logo from './Logo';
import { listarUsuariosDev } from '../api/tickets';
import { useSesion } from '../context/SesionContext';
import type { Perfil } from '../types/ticket';
import { mensajeDe } from '../utils/formato';

// Pantalla temporal de "login" para desarrollo. Se reemplaza por "Entrar con Microsoft".
export default function SelectorUsuarioDev() {
  const { iniciarComo } = useSesion();
  const navigate = useNavigate();
  const [usuarios, setUsuarios] = useState<Perfil[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    listarUsuariosDev()
      .then(setUsuarios)
      .catch((e) => setError(mensajeDe(e)));
  }, []);

  async function elegir(id: string) {
    try {
      await iniciarComo(id);
      navigate('/', { replace: true }); // la raíz redirige: administración -> panel, resto -> mis tickets
    } catch (e) {
      setError(mensajeDe(e));
    }
  }

  return (
    <main className="login">
      <div className="login__tema">
        <BotonTema />
      </div>
      <Logo alt="Pensemos SI · soluciones de industria" className="login__logo" />
      <h1>Tickets PSI</h1>
      <p className="aviso">Modo de pruebas: elige con qué usuario entrar.</p>
      {error && <p className="error">{error}</p>}
      <ul className="login__lista">
        {usuarios.map((u) => (
          <li key={u.id}>
            <button className="login__usuario" onClick={() => elegir(u.id)}>
              <span>{u.nombre ?? u.correo}</span>
              <small>
                {u.correo} · {u.rol}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listarUsuariosDev } from '../api/tickets';
import { useSesion } from '../context/SesionContext';
import type { Perfil } from '../types/ticket';
import { mensajeDe } from '../utils/formato';

// TEMPORAL (etapa de pruebas): entrar eligiendo un usuario de prueba.
// Para retirarlo cuando exista el login con Microsoft: borrar este archivo y su uso en
// PantallaLogin.tsx. El backend solo expone /dev/usuarios con AUTH_MODE=dev.
// Si el backend no ofrece la lista (producción), el bloque no se muestra.
export default function UsuariosPrueba() {
  const { iniciarComo } = useSesion();
  const navigate = useNavigate();
  const [usuarios, setUsuarios] = useState<Perfil[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    listarUsuariosDev()
      .then(setUsuarios)
      .catch(() => setUsuarios([]));
  }, []);

  async function elegir(id: string) {
    try {
      await iniciarComo(id);
      navigate('/', { replace: true }); // la raíz redirige: administración -> panel, resto -> mis tickets
    } catch (e) {
      setError(mensajeDe(e));
    }
  }

  if (usuarios.length === 0) return null;

  return (
    <section className="login__pruebas" aria-label="Modo de pruebas">
      <p className="login__pruebas-titulo">Modo de pruebas · solo desarrollo</p>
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
    </section>
  );
}

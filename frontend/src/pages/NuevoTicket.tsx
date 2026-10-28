import { useEffect, useState } from 'react';
import { listarFormularios } from '../api/tickets';
import FormularioTicket from '../components/FormularioTicket';
import type { FormularioDef } from '../types/formulario';
import type { TipoTicket } from '../types/ticket';
import { mensajeDe } from '../utils/formato';

export default function NuevoTicket() {
  const [formularios, setFormularios] = useState<FormularioDef[]>([]);
  const [tipo, setTipo] = useState<TipoTicket | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;
    listarFormularios()
      .then((d) => activo && setFormularios(d))
      .catch((e) => activo && setError(mensajeDe(e)))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, []);

  const seleccionado = formularios.find((f) => f.tipo === tipo);

  return (
    <section>
      <h1>Nuevo ticket</h1>
      {error && <p className="error">{error}</p>}
      {cargando ? (
        <p className="estado">Cargando formularios...</p>
      ) : (
        <>
          <p className="aviso">¿Qué tipo de ticket quieres crear?</p>
          <div className="selector-tipo">
            {formularios.map((f) => (
              <button
                key={f.tipo}
                type="button"
                className={f.tipo === tipo ? 'selector-tipo__opcion activa' : 'selector-tipo__opcion'}
                onClick={() => setTipo(f.tipo)}
              >
                <strong>{f.nombre}</strong>
                <small>{f.descripcion}</small>
              </button>
            ))}
          </div>

          {/* key={tipo}: al cambiar de tipo se reinicia el formulario por completo */}
          {seleccionado && <FormularioTicket key={seleccionado.tipo} formulario={seleccionado} />}
        </>
      )}
    </section>
  );
}

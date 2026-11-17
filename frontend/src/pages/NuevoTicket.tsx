import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listarFormularios } from '../api/tickets';
import BotonVolver from '../components/BotonVolver';
import FormularioTicket from '../components/FormularioTicket';
import { AvisosActivos } from '../components/PanelAvisos';
import IconoCatalogo from '../components/IconosCatalogo';
import { CATALOGO } from '../config/catalogo';
import type { FormularioDef } from '../types/formulario';
import { ETIQUETA_TIPO, mensajeDe } from '../utils/formato';

export default function NuevoTicket() {
  const [formularios, setFormularios] = useState<FormularioDef[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  // La tarjeta elegida vive en la URL (?opcion=equipos): el botón "atrás" vuelve al catálogo
  const [params, setParams] = useSearchParams();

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

  // Solo mostramos tarjetas cuyo formulario existe en el backend
  const opciones = CATALOGO.filter((o) => formularios.some((f) => f.tipo === o.tipo));
  const elegida = opciones.find((o) => o.id === params.get('opcion'));
  const formulario = elegida && formularios.find((f) => f.tipo === elegida.tipo);

  return (
    <section>
      <h1>Nuevo ticket</h1>
      {/* Antes de crear: si hay una falla general, el usuario puede ver que ya está reportada */}
      <AvisosActivos titulo="Avisos activos" nota="Si tu problema coincide con alguno de estos avisos, es posible que no necesites crear un ticket." />
      {error && <p className="error">{error}</p>}
      {cargando ? (
        <p className="estado">Cargando formularios...</p>
      ) : elegida && formulario ? (
        <>
          <div className="solicitud-elegida">
            <BotonVolver onClick={() => setParams({})}>Cambiar tipo</BotonVolver>
            <span className="solicitud-elegida__titulo">
              <span className="catalogo__icono catalogo__icono--chico">
                <IconoCatalogo nombre={elegida.icono} tamano={18} />
              </span>
              {elegida.titulo}
            </span>
          </div>
          {/* key: al cambiar de tarjeta se reinicia el formulario por completo */}
          <FormularioTicket key={elegida.id} formulario={formulario} />
        </>
      ) : (
        <>
          <p className="aviso">¿Qué necesitas? Elige el tipo de ticket para continuar.</p>
          <div className="catalogo">
            {opciones.map((o) => (
              <button
                key={o.id}
                type="button"
                className="catalogo__tarjeta"
                onClick={() => setParams({ opcion: o.id })}
              >
                <span className="catalogo__icono">
                  <IconoCatalogo nombre={o.icono} />
                </span>
                <strong className="catalogo__titulo">{o.titulo}</strong>
                <span className="catalogo__descripcion">{o.descripcion}</span>
                <span className="catalogo__tipo">{ETIQUETA_TIPO[o.tipo]}</span>
              </button>
            ))}
          </div>
          {opciones.length === 0 && <p className="estado">No hay tipos de ticket disponibles.</p>}
        </>
      )}
    </section>
  );
}

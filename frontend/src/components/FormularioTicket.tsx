import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorApi } from '../api/cliente';
import { crearTicket, obtenerSugerencias, subirAdjunto } from '../api/tickets';
import { useNotificaciones } from '../context/NotificacionesContext';
import { useSesion } from '../context/SesionContext';
import type { FormularioDef } from '../types/formulario';
import { mensajeDe, numeroTicket } from '../utils/formato';
import CampoFormulario from './CampoFormulario';
import SelectorImagenes from './SelectorImagenes';

export default function FormularioTicket({ formulario }: { formulario: FormularioDef }) {
  const { usuario } = useSesion();
  const navigate = useNavigate();
  const { notificar } = useNotificaciones();
  const nombre = usuario?.nombre ?? usuario?.correo ?? '';

  // Un valor por cada campo; algunos arrancan con el nombre de quien crea el ticket
  const [valores, setValores] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      formulario.campos.map((c) => [c.clave, c.valorPorDefecto === 'nombre_usuario' ? nombre : ''])
    )
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [archivos, setArchivos] = useState<File[]>([]);
  const [sugerencias, setSugerencias] = useState<Record<string, string[]>>({});
  const [enviando, setEnviando] = useState(false);

  // Si algún campo pide sugerencias, las traemos al abrir el formulario.
  // Son una ayuda opcional: si falla la consulta, el formulario funciona igual.
  useEffect(() => {
    if (!formulario.campos.some((c) => c.sugerencias)) return;
    let activo = true;
    obtenerSugerencias(formulario.tipo)
      .then((d) => activo && setSugerencias(d))
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [formulario]);

  function cambiar(clave: string, valor: string) {
    setValores((v) => ({ ...v, [clave]: valor }));
    setErrores((e) => ({ ...e, [clave]: '' })); // al corregir un campo, se quita su error
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorGeneral('');

    // Revisión rápida en el navegador (el backend vuelve a validar siempre)
    const faltantes: Record<string, string> = {};
    for (const c of formulario.campos) {
      if (c.obligatorio && !valores[c.clave]?.trim()) {
        faltantes[c.clave] = 'Este campo es obligatorio';
      }
    }
    setErrores(faltantes);
    if (Object.keys(faltantes).length > 0) return;

    setEnviando(true);
    try {
      const ticket = await crearTicket(formulario.tipo, valores);

      // El ticket ya existe: subimos las imágenes una por una. Si alguna falla no repetimos
      // el ticket; avisamos en su pantalla de detalle para que pueda adjuntarla de nuevo.
      const fallos: string[] = [];
      for (const a of archivos) {
        try {
          await subirAdjunto(ticket.id, a);
        } catch (errorSubida) {
          fallos.push(`${a.name}: ${mensajeDe(errorSubida)}`);
        }
      }
      notificar(`Ticket ${numeroTicket(ticket.id)} creado con éxito`);
      // "recienCreado": el botón Volver del detalle lleva a Mis tickets (no al formulario).
      // "replace": el formulario sale del historial, así "atrás" tampoco regresa a él.
      navigate(`/tickets/${ticket.id}`, {
        replace: true,
        state: { recienCreado: true, ...(fallos.length ? { avisos: fallos } : {}) },
      });
    } catch (err) {
      if (err instanceof ErrorApi && err.detalles.length > 0) {
        setErrores(Object.fromEntries(err.detalles.map((d) => [d.campo, d.mensaje])));
      } else {
        setErrorGeneral(mensajeDe(err));
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="formulario-ticket" onSubmit={enviar} noValidate>
      <p className="formulario-ticket__autor">
        Solicitado por: <strong>{nombre}</strong>
      </p>

      {formulario.campos.map((c) => (
        <CampoFormulario
          key={c.clave}
          campo={c}
          sugerencias={sugerencias[c.clave]}
          valor={valores[c.clave] ?? ''}
          error={errores[c.clave]}
          deshabilitado={enviando}
          onCambio={cambiar}
        />
      ))}

      <SelectorImagenes archivos={archivos} onCambio={setArchivos} deshabilitado={enviando} />

      {errorGeneral && <p className="error">{errorGeneral}</p>}
      <button type="submit" disabled={enviando}>
        {enviando ? (archivos.length ? 'Enviando ticket e imágenes...' : 'Enviando...') : 'Crear ticket'}
      </button>
    </form>
  );
}

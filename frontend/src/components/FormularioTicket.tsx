import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorApi } from '../api/cliente';
import { crearTicket } from '../api/tickets';
import { useSesion } from '../context/SesionContext';
import type { FormularioDef } from '../types/formulario';
import { mensajeDe } from '../utils/formato';
import CampoFormulario from './CampoFormulario';

export default function FormularioTicket({ formulario }: { formulario: FormularioDef }) {
  const { usuario } = useSesion();
  const navigate = useNavigate();
  const nombre = usuario?.nombre ?? usuario?.correo ?? '';

  // Un valor por cada campo; algunos arrancan con el nombre de quien crea el ticket
  const [valores, setValores] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      formulario.campos.map((c) => [c.clave, c.valorPorDefecto === 'nombre_usuario' ? nombre : ''])
    )
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);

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
      await crearTicket(formulario.tipo, valores);
      navigate('/mis-tickets');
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
          valor={valores[c.clave] ?? ''}
          error={errores[c.clave]}
          deshabilitado={enviando}
          onCambio={cambiar}
        />
      ))}

      {errorGeneral && <p className="error">{errorGeneral}</p>}
      <button type="submit" disabled={enviando}>
        {enviando ? 'Enviando...' : 'Crear ticket'}
      </button>
    </form>
  );
}

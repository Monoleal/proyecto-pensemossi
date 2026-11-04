import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { editarEntradaBanco, guardarEnBanco, obtenerEntradaDeTicket } from '../api/banco';
import type { EntradaBanco, Perfil, Ticket } from '../types/ticket';
import { formatoFecha, mensajeDe, nombreDe } from '../utils/formato';
import CamposBanco from './CamposBanco';
import DialogoConfirmacion from './DialogoConfirmacion';

interface Props {
  ticket: Ticket;
  usuario: Perfil;
  pasos: string[];
  onActualizado: () => Promise<void>;
}

// Banco de conocimiento dentro del detalle (solo administración, solo tickets finalizados):
// muestra la entrada si existe (con editar/retirar) o permite "Agregar al banco" si se olvidó.
export default function SeccionBanco({ ticket, usuario, pasos, onActualizado }: Props) {
  const [entrada, setEntrada] = useState<EntradaBanco | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [abierto, setAbierto] = useState(false); // diálogo de agregar/editar
  const [resumen, setResumen] = useState('');
  const [etiquetas, setEtiquetas] = useState<string[]>([]);

  const esAdmin = usuario.rol === 'administracion';
  const finalizado = ticket.estado === 'finalizado';

  const cargar = useCallback(async () => {
    try {
      setEntrada(await obtenerEntradaDeTicket(ticket.id));
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  }, [ticket.id]);

  useEffect(() => {
    if (esAdmin && finalizado) cargar();
  }, [esAdmin, finalizado, cargar]);

  if (!esAdmin || !finalizado || cargando) return null;

  function abrir() {
    if (entrada) {
      setResumen(entrada.resumen);
      setEtiquetas(entrada.etiquetas);
    } else {
      setResumen(pasos.map((p) => `- ${p}`).join('\n'));
      setEtiquetas([]);
    }
    setError('');
    setAbierto(true);
  }

  async function ejecutar(accion: () => Promise<unknown>) {
    setOcupado(true);
    setError('');
    try {
      await accion();
      await cargar();
      await onActualizado(); // el historial muestra el nuevo evento
      setAbierto(false);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  const incompleto = resumen.trim().length < 10 || etiquetas.length === 0;

  return (
    <section className="banco-seccion">
      <h2>Banco de conocimiento</h2>
      {error && !abierto && <p className="error">{error}</p>}

      {!entrada && (
        <>
          <p className="aviso">Este ticket no está en el banco de conocimiento.</p>
          <button onClick={abrir}>Agregar al banco</button>
        </>
      )}

      {entrada && (
        <article className={`banco-entrada${entrada.activo ? '' : ' banco-entrada--retirada'}`}>
          {!entrada.activo && <p className="aviso">Entrada retirada: no aparece en las consultas.</p>}
          <p className="banco-entrada__resumen">{entrada.resumen}</p>
          <p className="banco-entrada__etiquetas">
            {entrada.etiquetas.map((t) => (
              <Link key={t} className="etiqueta" to={`/banco?etiqueta=${t}`}>
                #{t}
              </Link>
            ))}
          </p>
          <small className="aviso">
            Guardado por {nombreDe(entrada.creador)} · {formatoFecha(entrada.creado_en)}
          </small>
          <div className="banco-entrada__acciones">
            <button className="btn-secundario" onClick={abrir} disabled={ocupado}>
              Editar
            </button>
            <button
              className="btn-secundario"
              disabled={ocupado}
              onClick={() => ejecutar(() => editarEntradaBanco(entrada.id, { activo: !entrada.activo }))}
            >
              {entrada.activo ? 'Retirar del banco' : 'Reactivar'}
            </button>
          </div>
        </article>
      )}

      <DialogoConfirmacion
        abierto={abierto}
        titulo={entrada ? 'Editar entrada del banco' : 'Agregar al banco de conocimiento'}
        mensaje="Escribe una solución clara y breve. Solo se guarda este texto, no los datos del solicitante."
        textoConfirmar={entrada ? 'Guardar cambios' : 'Guardar en el banco'}
        ocupado={ocupado}
        ancho
        confirmarDeshabilitado={incompleto}
        onCancelar={() => setAbierto(false)}
        onConfirmar={() =>
          ejecutar(() =>
            entrada
              ? editarEntradaBanco(entrada.id, { resumen, etiquetas })
              : guardarEnBanco(ticket.id, { resumen, etiquetas }, false)
          )
        }
      >
        <CamposBanco resumen={resumen} etiquetas={etiquetas} onResumen={setResumen} onEtiquetas={setEtiquetas} deshabilitado={ocupado} />
        {error && <p className="error">{error}</p>}
      </DialogoConfirmacion>
    </section>
  );
}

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
  const [confirmar, setConfirmar] = useState<'editar' | 'retirar' | 'reactivar' | null>(null); // aviso previo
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
      setConfirmar(null);
    } catch (e) {
      setError(mensajeDe(e));
      setConfirmar(null); // se vuelve al diálogo (o a la sección) para que se vea el error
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
              onClick={() => setConfirmar(entrada.activo ? 'retirar' : 'reactivar')}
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
          // Agregar es seguro y se hace directo; editar una entrada existente pide confirmar antes
          entrada
            ? setConfirmar('editar')
            : ejecutar(() => guardarEnBanco(ticket.id, { resumen, etiquetas }, false))
        }
      >
        <CamposBanco resumen={resumen} etiquetas={etiquetas} onResumen={setResumen} onEtiquetas={setEtiquetas} deshabilitado={ocupado} />
        {error && <p className="error">{error}</p>}
      </DialogoConfirmacion>

      {/* Aviso previo: evita retirar o modificar una entrada por error */}
      <DialogoConfirmacion
        abierto={confirmar !== null}
        titulo={
          confirmar === 'retirar'
            ? '¿Retirar esta entrada del banco?'
            : confirmar === 'reactivar'
              ? '¿Reactivar esta entrada?'
              : '¿Guardar los cambios?'
        }
        mensaje={
          confirmar === 'retirar'
            ? 'Dejará de aparecer en las consultas del banco. No se borra: podrás reactivarla cuando quieras.'
            : confirmar === 'reactivar'
              ? 'Volverá a aparecer en las consultas del banco.'
              : 'Se reemplazarán la solución y las etiquetas actuales de esta entrada por las que escribiste.'
        }
        textoConfirmar={
          confirmar === 'retirar' ? 'Sí, retirar' : confirmar === 'reactivar' ? 'Sí, reactivar' : 'Sí, guardar cambios'
        }
        ocupado={ocupado}
        onCancelar={() => setConfirmar(null)}
        onConfirmar={() => {
          if (!entrada || !confirmar) return;
          if (confirmar === 'editar') return ejecutar(() => editarEntradaBanco(entrada.id, { resumen, etiquetas }));
          return ejecutar(() => editarEntradaBanco(entrada.id, { activo: confirmar === 'reactivar' }));
        }}
      />
    </section>
  );
}

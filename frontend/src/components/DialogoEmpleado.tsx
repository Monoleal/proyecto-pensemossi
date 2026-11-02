import { useEffect, useRef, useState } from 'react';
import { ErrorApi } from '../api/cliente';
import { agregarEmpleado, editarEmpleado } from '../api/personal';
import type { Empleado } from '../types/personal';
import { mensajeDe } from '../utils/formato';
import { cambiosDeEdicion, ETIQUETA_CAMPO, valorCampo } from '../utils/personal';

interface Props {
  abierto: boolean;
  empleado: Empleado | null; // null = agregar una persona nueva
  onCerrar: () => void;
  onGuardado: (empleado: Empleado, modo: 'agregar' | 'editar') => void;
  // Error que no se arregla desde el formulario (p. ej. otra persona editó a la vez)
  onFallo: (mensaje: string) => void;
}

const VACIO = { nombre: '', ods: '', contrato: '', fecha_ingreso: '', correo: '' };
const CORREO_VALIDO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Formulario para agregar o editar una persona, en dos pasos: primero se llenan los datos y
// luego se muestra QUÉ va a cambiar para confirmarlo. Usa el <dialog> del navegador, igual
// que DialogoConfirmacion. El correo identifica a la persona, por eso al editar no se toca.
export default function DialogoEmpleado({ abierto, empleado, onCerrar, onGuardado, onFallo }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [v, setV] = useState(VACIO);
  const [paso, setPaso] = useState<'formulario' | 'confirmar'>('formulario');
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const editando = empleado !== null;

  // Al abrir: cargar los valores actuales (o vacío) y volver al primer paso
  useEffect(() => {
    if (!abierto) return;
    setV(
      empleado
        ? {
            nombre: empleado.nombre,
            ods: empleado.ods ?? '',
            contrato: empleado.contrato ?? '',
            fecha_ingreso: empleado.fecha_ingreso ?? '',
            correo: empleado.correo,
          }
        : VACIO
    );
    setPaso('formulario');
    setErrores([]);
    setGuardando(false);
  }, [abierto, empleado]);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  const cambios = empleado ? cambiosDeEdicion(empleado, v) : [];
  const puedeRevisar =
    v.nombre.trim().length >= 2 && (editando || CORREO_VALIDO.test(v.correo.trim())) && (!editando || cambios.length > 0);

  const poner = (campo: keyof typeof VACIO) => (e: { target: { value: string } }) =>
    setV((prev) => ({ ...prev, [campo]: e.target.value }));

  async function guardar() {
    setGuardando(true);
    const datos = {
      nombre: v.nombre.trim(),
      ods: v.ods.trim() || null,
      contrato: v.contrato.trim() || null,
      fecha_ingreso: v.fecha_ingreso || null,
    };
    try {
      const r = empleado
        ? await editarEmpleado(empleado.id, empleado.actualizado_en, datos)
        : await agregarEmpleado({ ...datos, correo: v.correo.trim().toLowerCase() });
      onGuardado(r, empleado ? 'editar' : 'agregar');
    } catch (e) {
      const porCampo = e instanceof ErrorApi && e.detalles.length > 0;
      if (porCampo || !empleado) {
        // Se puede corregir: se muestra el motivo y se vuelve al formulario
        setErrores(porCampo ? (e as ErrorApi).detalles.map((d) => d.mensaje) : [mensajeDe(e)]);
        setPaso('formulario');
      } else {
        onFallo(mensajeDe(e)); // al editar, casi siempre es una edición simultánea: hay que recargar
      }
    } finally {
      setGuardando(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="dialogo dialogo--empleado"
      onCancel={(e) => {
        e.preventDefault(); // Esc: dejamos que sea React quien lo cierre
        if (!guardando) onCerrar();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !guardando) onCerrar(); // clic en el fondo oscuro
      }}
    >
      <form
        className="dialogo__contenido"
        onSubmit={(e) => {
          e.preventDefault();
          if (paso === 'formulario') {
            if (puedeRevisar) setPaso('confirmar');
          } else {
            guardar();
          }
        }}
      >
        {paso === 'formulario' ? (
          <>
            <h2>{editando ? 'Editar persona' : 'Agregar persona'}</h2>
            {errores.length > 0 && (
              <div className="error" role="alert">
                {errores.map((m) => (
                  <div key={m}>{m}</div>
                ))}
              </div>
            )}

            <label className="campo-empleado">
              <span>Nombre *</span>
              <input value={v.nombre} onChange={poner('nombre')} maxLength={200} required />
            </label>
            <label className="campo-empleado">
              <span>ODS</span>
              <input value={v.ods} onChange={poner('ods')} maxLength={60} />
            </label>
            <label className="campo-empleado">
              <span>Contrato</span>
              <input value={v.contrato} onChange={poner('contrato')} maxLength={100} />
            </label>
            <label className="campo-empleado">
              <span>Fecha de ingreso</span>
              <input type="date" value={v.fecha_ingreso} onChange={poner('fecha_ingreso')} />
            </label>
            <label className="campo-empleado">
              <span>Correo {!editando && '*'}</span>
              <input
                type="email"
                value={v.correo}
                onChange={poner('correo')}
                readOnly={editando}
                maxLength={200}
                required={!editando}
              />
              {editando && <small>El correo identifica a la persona y no se puede cambiar.</small>}
            </label>

            {editando && cambios.length === 0 && (
              <small className="aviso">Modifica algún dato para poder guardar.</small>
            )}
            <div className="dialogo__botones">
              <button type="button" className="btn-secundario" onClick={onCerrar}>
                Cancelar
              </button>
              <button type="submit" disabled={!puedeRevisar}>
                Revisar cambios
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>{editando ? '¿Guardar estos cambios?' : '¿Agregar a esta persona?'}</h2>
            {empleado ? (
              <>
                <p>
                  <strong>{empleado.nombre}</strong>
                </p>
                <ul className="resumen-cambios">
                  {cambios.map((c) => (
                    <li key={c.campo}>
                      {ETIQUETA_CAMPO[c.campo]}: {valorCampo(c.campo, c.antes)} →{' '}
                      <strong>{valorCampo(c.campo, c.despues)}</strong>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <ul className="resumen-cambios">
                <li>Nombre: <strong>{v.nombre.trim()}</strong></li>
                <li>ODS: {valorCampo('ods', v.ods.trim() || null)}</li>
                <li>Contrato: {valorCampo('contrato', v.contrato.trim() || null)}</li>
                <li>Fecha de ingreso: {valorCampo('fecha_ingreso', v.fecha_ingreso || null)}</li>
                <li>Correo: <strong>{v.correo.trim().toLowerCase()}</strong></li>
              </ul>
            )}
            <p className="aviso">
              Los demás usuarios con acceso verán {editando ? 'este cambio' : 'esta incorporación'} en el
              panel «Cambios recientes».
            </p>
            <div className="dialogo__botones">
              <button type="button" className="btn-secundario" onClick={() => setPaso('formulario')} disabled={guardando}>
                Volver
              </button>
              <button type="submit" disabled={guardando}>
                {guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Agregar persona'}
              </button>
            </div>
          </>
        )}
      </form>
    </dialog>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { crearInventario, editarInventario } from '../../api/inventario';
import { ErrorApi } from '../../api/cliente';
import type { ColDef, OpcionesInv, RecursoDef } from '../../types/inventario';
import { mensajeDe } from '../../utils/formato';
import DialogoConfirmacion from '../DialogoConfirmacion';

type Fila = Record<string, unknown>;

interface Props {
  recurso: RecursoDef;
  fila: Fila | null; // null = crear
  abierto: boolean;
  opciones: OpcionesInv;
  existentes: Fila[]; // para sugerir valores ya usados (proveedor, sistema operativo...)
  onCerrar: () => void;
  onGuardado: () => void;
}

const comoTexto = (v: unknown) => (v === null || v === undefined ? '' : String(v));

// Formulario único para crear y editar, armado a partir de las columnas del recurso
export default function FormularioInventario({ recurso, fila, abierto, opciones, existentes, onCerrar, onGuardado }: Props) {
  const editable = useMemo(
    () => recurso.columnas.filter((c) => c.clave !== 'activo' && !(c.soloCreacion && fila)),
    [recurso, fila]
  );
  const [valores, setValores] = useState<Record<string, string>>({});
  const [textos, setTextos] = useState<Record<string, string>>({}); // lo que se escribe al buscar usuario/licencia
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setValores(Object.fromEntries(editable.map((c) => [c.clave, fila ? comoTexto(fila[c.clave]) : comoTexto(c.porDefecto)])));
    setTextos(
      Object.fromEntries(
        editable
          .filter((c) => c.tipo === 'relacion')
          .map((c) => {
            const id = fila ? comoTexto(fila[c.clave]) : '';
            const o = id ? listaRelacion(c).find((x) => x.valor === id) : undefined;
            return [c.clave, o?.etiqueta ?? ''];
          })
      )
    );
    setErrores({});
    setGeneral('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, fila, editable]);

  const sugerencias = (c: ColDef) => [...new Set(existentes.map((f) => comoTexto(f[c.clave]).trim()).filter(Boolean))].sort();

  async function guardar() {
    const payload: Fila = {};
    const nuevos: Record<string, string> = {};
    for (const c of editable) {
      const v = (valores[c.clave] ?? '').trim();
      if (c.tipo === 'relacion' && !v && (textos[c.clave] ?? '').trim()) nuevos[c.clave] = 'Elige una opción de la lista';
      if (c.obligatorio && !v) nuevos[c.clave] = 'Este campo es obligatorio';
      payload[c.clave] = v === '' ? null : c.tipo === 'numero' || c.tipo === 'relacion' ? Number(v) : v;
    }
    if (Object.keys(nuevos).length) return setErrores(nuevos);
    setOcupado(true);
    setGeneral('');
    try {
      if (fila) await editarInventario(recurso.id, Number(fila.id), payload);
      else await crearInventario(recurso.id, payload);
      onGuardado();
    } catch (e) {
      if (e instanceof ErrorApi && e.detalles.length) {
        setErrores(Object.fromEntries(e.detalles.map((d) => [d.campo, d.mensaje])));
        setGeneral(e.message);
      } else setGeneral(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  function listaRelacion(c: ColDef): { valor: string; etiqueta: string }[] {
    return c.relacion === 'usuario'
      ? opciones.usuarios.map((u) => ({ valor: String(u.id), etiqueta: `${u.nombre} (${u.codigo})` }))
      : opciones.licencias.map((l) => ({ valor: String(l.id), etiqueta: `${l.nombre} (${l.codigo})` }));
  }
  function opcionesDe(c: ColDef) {
    return c.tipo === 'seleccion' ? (c.opciones ?? []) : listaRelacion(c);
  }
  // Al escribir se busca por nombre o por código; el valor queda fijo solo si coincide con una opción
  function escribirRelacion(c: ColDef, texto: string) {
    const t = texto.trim().toLowerCase();
    const lista = listaRelacion(c);
    const exacta = lista.find((o) => o.etiqueta.toLowerCase() === t);
    setTextos((p) => ({ ...p, [c.clave]: texto }));
    setValores((p) => ({ ...p, [c.clave]: exacta?.valor ?? '' }));
  }

  return (
    <DialogoConfirmacion
      abierto={abierto}
      ancho
      titulo={fila ? `Editar ${recurso.nombreSingular}` : `Agregar ${recurso.nombreSingular}`}
      mensaje={fila ? 'Los cambios quedan registrados en el historial.' : 'Completa los datos. Los campos con * son obligatorios.'}
      textoConfirmar="Guardar"
      ocupado={ocupado}
      onConfirmar={guardar}
      onCancelar={onCerrar}
    >
      <div className="inv-form">
        {editable.map((c) => {
          const id = `inv-${recurso.id}-${c.clave}`;
          const comun = {
            id,
            value: valores[c.clave] ?? '',
            'aria-invalid': errores[c.clave] ? (true as const) : undefined,
            onChange: (e: { target: { value: string } }) => setValores((p) => ({ ...p, [c.clave]: e.target.value })),
          };
          return (
            <div className={`campo${c.tipo === 'textoLargo' || c.tipo === 'relacion' ? ' inv-form__ancho' : ''}`} key={c.clave}>
              <label htmlFor={id}>
                {c.etiqueta} {c.obligatorio && <span className="campo__req">*</span>}
              </label>
              {c.tipo === 'textoLargo' ? (
                <textarea rows={3} maxLength={c.maxLongitud} {...comun} />
              ) : c.tipo === 'relacion' ? (
                <>
                  <input
                    id={id}
                    type="text"
                    autoComplete="off"
                    placeholder={`Escribe para buscar ${c.relacion === 'usuario' ? 'por nombre o código' : 'la licencia'}...`}
                    list={`${id}-lista`}
                    value={textos[c.clave] ?? ''}
                    aria-invalid={errores[c.clave] ? true : undefined}
                    onChange={(e) => escribirRelacion(c, e.target.value)}
                  />
                  <datalist id={`${id}-lista`}>
                    {listaRelacion(c).map((o) => (
                      <option key={o.valor} value={o.etiqueta} />
                    ))}
                  </datalist>
                </>
              ) : c.tipo === 'seleccion' ? (
                <select {...comun}>
                  <option value="">{c.obligatorio ? 'Elegir...' : '— Sin dato —'}</option>
                  {opcionesDe(c).map((o) => (
                    <option key={o.valor} value={o.valor}>
                      {o.etiqueta}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <input
                    type={c.tipo === 'fecha' ? 'date' : c.tipo === 'numero' ? 'number' : 'text'}
                    step={c.tipo === 'numero' ? 'any' : undefined}
                    min={c.tipo === 'numero' ? 0 : undefined}
                    maxLength={c.maxLongitud}
                    list={c.sugerencias ? `${id}-lista` : undefined}
                    {...comun}
                  />
                  {c.sugerencias && (
                    <datalist id={`${id}-lista`}>
                      {sugerencias(c).map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  )}
                </>
              )}
              {c.ayuda && <span className="campo__ayuda">{c.ayuda}</span>}
              {errores[c.clave] && <span className="campo__error">{errores[c.clave]}</span>}
            </div>
          );
        })}
        {general && <p className="error inv-form__ancho">{general}</p>}
      </div>
    </DialogoConfirmacion>
  );
}

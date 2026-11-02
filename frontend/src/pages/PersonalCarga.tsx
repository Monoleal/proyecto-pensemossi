import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { aplicarCarga, previaCarga } from '../api/personal';
import BotonArchivos from '../components/BotonArchivos';
import BotonVolver from '../components/BotonVolver';
import DialogoConfirmacion from '../components/DialogoConfirmacion';
import { useNotificaciones } from '../context/NotificacionesContext';
import type { PreviaCarga } from '../types/personal';
import { mensajeDe } from '../utils/formato';
import { ETIQUETA_CAMBIO, ETIQUETA_CAMPO, valorCampo } from '../utils/personal';
import '../styles-personal.css';

export default function PersonalCarga() {
  const navigate = useNavigate();
  const { notificar } = useNotificaciones();
  const [archivo, setArchivo] = useState<File | null>(null);
  const [retirar, setRetirar] = useState(true);
  const [previa, setPrevia] = useState<PreviaCarga | null>(null);
  const [analizando, setAnalizando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  const [error, setError] = useState('');

  async function analizar(f: File, retirarNoAparecen: boolean) {
    setAnalizando(true);
    setError('');
    try {
      setPrevia(await previaCarga(f, retirarNoAparecen));
    } catch (e) {
      setPrevia(null);
      setError(mensajeDe(e));
    } finally {
      setAnalizando(false);
    }
  }

  function alElegir(archivos: File[]) {
    const f = archivos[0];
    if (!f) return;
    setArchivo(f);
    analizar(f, retirar);
  }

  // Cambiar la casilla cambia el resultado (quiénes quedan como retirados): se recalcula
  function alCambiarRetirar(valor: boolean) {
    setRetirar(valor);
    if (archivo) analizar(archivo, valor);
  }

  async function confirmar() {
    if (!archivo || !previa) return;
    setAplicando(true);
    try {
      const r = await aplicarCarga(archivo.name, retirar, previa.filas);
      notificar(
        `Carga aplicada: ${r.nuevos} nuevos, ${r.modificados} modificados, ${r.reactivados} reactivados y ${r.retirados} retirados`
      );
      navigate('/personal');
    } catch (e) {
      setConfirmando(false);
      setError(mensajeDe(e));
    } finally {
      setAplicando(false);
    }
  }

  const r = previa?.resultado ?? null;
  const hayErrores = (previa?.errores.length ?? 0) > 0;
  const aCambiar = r ? r.nuevos + r.modificados + r.reactivados + r.retirados : 0;
  const puedeConfirmar = Boolean(r) && !hayErrores && aCambiar > 0 && !analizando;
  // Personas cuyo último cambio fue una edición hecha a mano en la plataforma
  const manuales = r ? r.detalle.filter((d) => d.manual).length : 0;

  return (
    <section className="carga">
      <div>
        <BotonVolver onClick={() => navigate('/personal')}>Volver a Personal</BotonVolver>
      </div>
      <h1>Cargar Excel de personal</h1>
      <p className="aviso">
        Sube el Excel con el personal activo. Antes de guardar nada verás qué cambiaría. Se necesitan
        al menos las columnas <strong>Nombre</strong> y <strong>Correo</strong>; también se leen ODS,
        Contrato y Fecha de ingreso. El correo identifica a cada persona.
      </p>

      <div className="archivo-fila">
        <BotonArchivos
          id="excel-personal"
          texto={archivo ? 'Elegir otro archivo' : 'Elegir archivo Excel'}
          accept=".xlsx"
          deshabilitado={analizando || aplicando}
          onElegir={alElegir}
          icono={<IconoExcel />}
        />
        {archivo && <span className="carga__nombre">{archivo.name}</span>}
      </div>

      {error && <p className="error">{error}</p>}
      {analizando && <p className="estado">Analizando el archivo...</p>}

      {previa && !analizando && (
        <>
          <p className="carga__columnas">
            Columnas reconocidas:{' '}
            {Object.entries(previa.columnas)
              .map(([campo, encabezado]) => `${ETIQUETA_CAMPO[campo] ?? campo} ← «${encabezado}»`)
              .join(' · ')}
            {previa.ignoradas.length > 0 && (
              <>
                <br />
                Ignoradas: {previa.ignoradas.map((i) => `«${i}»`).join(', ')}
              </>
            )}
          </p>

          {hayErrores && (
            <div className="carga__errores" role="alert">
              <strong>
                Hay {previa.errores.length} {previa.errores.length === 1 ? 'fila con problemas' : 'filas con problemas'}.
                Corrígelas en el Excel y vuelve a subirlo: no se puede cargar hasta entonces.
              </strong>
              <ul>
                {previa.errores.map((e) => (
                  <li key={e.fila}>
                    Fila {e.fila}: {e.mensaje}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {r && (
            <>
              <label className="carga__retirar">
                <input
                  type="checkbox"
                  checked={retirar}
                  onChange={(e) => alCambiarRetirar(e.target.checked)}
                  disabled={aplicando}
                />
                Marcar como retirados a quienes estén activos y no aparezcan en este archivo
              </label>

              <div className="kpis">
                <Resumen valor={r.nuevos} etiqueta="Nuevos" />
                <Resumen valor={r.modificados} etiqueta="Modificados" />
                <Resumen valor={r.reactivados} etiqueta="Reactivados" />
                <Resumen valor={r.retirados} etiqueta="Retirados" />
                <Resumen valor={r.sin_cambios} etiqueta="Sin cambios" />
              </div>

              {manuales > 0 && (
                <div className="carga__aviso" role="alert">
                  <strong>
                    Atención: {manuales} {manuales === 1 ? 'persona fue editada' : 'personas fueron editadas'} a
                    mano en la plataforma.
                  </strong>{' '}
                  Esta carga sobrescribiría esos cambios (o retiraría a quienes se agregaron a mano y no están
                  en el Excel). Revisa las filas marcadas «Editado a mano» antes de confirmar.
                </div>
              )}

              {r.detalle.length > 0 ? (
                <div className="tabla-contenedor carga__detalle">
                  <table className="tabla">
                    <thead>
                      <tr>
                        <th>Qué pasa</th>
                        <th>Nombre</th>
                        <th>Correo</th>
                        <th>Cambios</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.detalle.map((d) => (
                        <tr key={`${d.tipo}-${d.correo}`}>
                          <td>
                            <span className={`cambio__tipo cambio__tipo--${d.tipo}`}>{ETIQUETA_CAMBIO[d.tipo]}</span>
                          </td>
                          <td>
                            {d.nombre}
                            {d.manual && <span className="etiqueta-manual">Editado a mano</span>}
                          </td>
                          <td>{d.correo}</td>
                          <td>
                            {d.cambios.length === 0
                              ? '—'
                              : d.cambios.map((c) => (
                                  <div key={c.campo}>
                                    {ETIQUETA_CAMPO[c.campo] ?? c.campo}: {valorCampo(c.campo, c.antes)} →{' '}
                                    <strong>{valorCampo(c.campo, c.despues)}</strong>
                                  </div>
                                ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="estado">El archivo coincide con lo que ya está cargado: no hay nada que cambiar.</p>
              )}

              <div className="carga__acciones">
                <Link to="/personal" className="btn-secundario boton-enlace boton-enlace--secundario">
                  Cancelar
                </Link>
                <button type="button" disabled={!puedeConfirmar} onClick={() => setConfirmando(true)}>
                  Confirmar carga
                </button>
              </div>
            </>
          )}
        </>
      )}

      <DialogoConfirmacion
        abierto={confirmando}
        titulo="¿Aplicar esta carga?"
        mensaje={
          r
            ? `Se agregarán ${r.nuevos}, se modificarán ${r.modificados}, se reactivarán ${r.reactivados} y se retirarán ${r.retirados} personas.${
                manuales > 0 ? ` Ojo: ${manuales} de ellas fueron editadas a mano y se sobrescribirían.` : ''
              } Los demás usuarios verán estos cambios en el panel.`
            : ''
        }
        textoConfirmar="Aplicar carga"
        ocupado={aplicando}
        onConfirmar={confirmar}
        onCancelar={() => setConfirmando(false)}
      />
    </section>
  );
}

function Resumen({ valor, etiqueta }: { valor: number; etiqueta: string }) {
  return (
    <div className="kpi">
      <span className="kpi__valor">{valor}</span>
      <span className="kpi__etiqueta">{etiqueta}</span>
    </div>
  );
}

function IconoExcel() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
    </svg>
  );
}

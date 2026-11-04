import { useEffect, useState } from 'react';
import { importarInventario } from '../../api/inventario';
import type { FilaCarga, FilaPrevia, RecursoDef, VistaPreviaCarga } from '../../types/inventario';
import { leerExcel, type LecturaExcel } from '../../utils/excelInventario';
import { mensajeDe } from '../../utils/formato';
import DialogoConfirmacion from '../DialogoConfirmacion';

interface Props {
  recurso: RecursoDef;
  archivo: File | null; // al elegir un archivo se abre el diálogo
  onCerrar: () => void;
  onAplicado: () => void;
}

const texto = (v: unknown) => (v === null || v === undefined || v === '' ? 'vacío' : String(v));

function Muestra({ titulo, filas }: { titulo: string; filas: FilaPrevia[] }) {
  if (!filas.length) return null;
  return (
    <details className="importar__detalle">
      <summary>{titulo}</summary>
      <ul>
        {filas.map((f) => (
          <li key={f.fila}>
            <b>
              Fila {f.fila} · {f.etiqueta}
            </b>
            {f.cambios.map((c) => (
              <div key={c.campo} className="importar__cambio">
                {c.campo}: <s>{texto(c.antes)}</s> → <b>{texto(c.despues)}</b>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </details>
  );
}

// Carga de Excel en dos pasos: 1) vista previa (no se guarda nada) 2) aplicar
export default function DialogoImportar({ recurso, archivo, onCerrar, onAplicado }: Props) {
  const [lectura, setLectura] = useState<LecturaExcel | null>(null);
  const [previa, setPrevia] = useState<VistaPreviaCarga | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    setLectura(null);
    setPrevia(null);
    setError('');
    if (!archivo) return;
    let vigente = true;
    setOcupado(true);
    (async () => {
      try {
        const l = await leerExcel(archivo, recurso);
        if (!vigente) return;
        setLectura(l);
        if (l.filas.length === 0) throw new Error('El archivo no tiene filas con datos');
        const p = await importarInventario(recurso.id, l.filas as FilaCarga[], false, archivo.name);
        if (vigente) setPrevia(p);
      } catch (e) {
        if (vigente) setError(mensajeDe(e));
      } finally {
        if (vigente) setOcupado(false);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [archivo, recurso]);

  async function aplicar() {
    if (!lectura || !archivo) return;
    setOcupado(true);
    setError('');
    try {
      await importarInventario(recurso.id, lectura.filas, true, archivo.name);
      onAplicado();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  const hayCambios = !!previa && previa.nuevos + previa.modificados > 0;
  return (
    <DialogoConfirmacion
      abierto={!!archivo}
      ancho
      titulo={`Cargar Excel · ${recurso.nombre}`}
      mensaje={archivo ? `${archivo.name}. Revisa el resumen: nada se guarda hasta que confirmes. Las filas que no estén en el archivo no se borran.` : ''}
      textoConfirmar={hayCambios ? `Aplicar ${previa!.nuevos + previa!.modificados} cambios` : 'Aplicar'}
      ocupado={ocupado}
      confirmarDeshabilitado={!hayCambios}
      onConfirmar={aplicar}
      onCancelar={onCerrar}
    >
      <div className="importar">
        {ocupado && !previa && <p className="aviso">Leyendo y validando el archivo...</p>}
        {error && <p className="error">{error}</p>}
        {lectura && lectura.columnasIgnoradas.length > 0 && (
          <p className="aviso">Columnas que no se cargan (calculadas o desconocidas): {lectura.columnasIgnoradas.join(', ')}</p>
        )}
        {previa && (
          <>
            <div className="kpis importar__kpis">
              <div className="kpi"><span className="kpi__valor">{previa.nuevos}</span><span className="kpi__etiqueta">Nuevos</span></div>
              <div className="kpi"><span className="kpi__valor">{previa.modificados}</span><span className="kpi__etiqueta">Con cambios</span></div>
              <div className="kpi"><span className="kpi__valor">{previa.sinCambios}</span><span className="kpi__etiqueta">Sin cambios</span></div>
              <div className="kpi"><span className="kpi__valor">{previa.totalErrores}</span><span className="kpi__etiqueta">Con error</span></div>
            </div>
            {previa.totalErrores > 0 && (
              <details className="importar__detalle" open>
                <summary>Filas con error (no se cargarán)</summary>
                <ul>
                  {previa.errores.map((e) => (
                    <li key={`${e.fila}-${e.mensaje}`}>Fila {e.fila}: {e.mensaje}</li>
                  ))}
                  {previa.totalErrores > previa.errores.length && <li>... y {previa.totalErrores - previa.errores.length} más</li>}
                </ul>
              </details>
            )}
            <Muestra titulo="Filas que se modificarán" filas={previa.muestraModificados} />
            <Muestra titulo="Filas nuevas" filas={previa.muestraNuevos} />
          </>
        )}
      </div>
    </DialogoConfirmacion>
  );
}

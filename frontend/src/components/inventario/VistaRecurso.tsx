import { useMemo, useRef, useState, type ReactNode } from 'react';
import { editarInventario } from '../../api/inventario';
import { useFiltrosUrl, valido } from '../../hooks/useFiltrosUrl';
import type { OpcionesInv, RecursoDef } from '../../types/inventario';
import { exportarExcel, type ColumnaExtra } from '../../utils/excelInventario';
import { mensajeDe } from '../../utils/formato';
import BotonLimpiar from '../BotonLimpiar';
import DialogoConfirmacion from '../DialogoConfirmacion';
import DialogoImportar from './DialogoImportar';
import FormularioInventario from './FormularioInventario';

export interface ColumnaTabla<T> {
  titulo: string;
  celda: (f: T) => ReactNode;
  derecha?: boolean;
  recortar?: boolean; // texto largo: se corta con "…" y se ve completo al pasar el mouse
}

interface Props<T extends { id: number; activo: boolean }> {
  recurso: RecursoDef;
  filas: T[];
  columnas: ColumnaTabla<T>[];
  texto: (f: T) => string; // lo que busca el cuadro de búsqueda
  nombreDe: (f: T) => string; // para los mensajes de confirmación
  estados?: { opciones: string[]; de: (f: T) => string };
  alertas?: (f: T) => string[];
  extrasExcel?: ColumnaExtra[];
  opciones: OpcionesInv;
  onCambio: () => void;
}

// Tabla con búsqueda, filtros (guardados en la URL), alta, edición, retiro/reactivación,
// carga de Excel y exportación. Sirve igual para equipos, licencias, usuarios y catálogo.
export default function VistaRecurso<T extends { id: number; activo: boolean }>({
  recurso, filas, columnas, texto, nombreDe, estados, alertas, extrasExcel, opciones, onCambio,
}: Props<T>) {
  const { params, consulta, texto: busqueda, escribirTexto, cambiar, limpiar } = useFiltrosUrl();
  const estado = valido(params.get('estado'), estados?.opciones ?? [], '');
  const soloAlerta = params.get('alerta') === '1';
  const verRetirados = params.get('retirados') === '1';

  const [editando, setEditando] = useState<{ fila: T | null } | null>(null);
  const [aRetirar, setARetirar] = useState<T | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const selector = useRef<HTMLInputElement>(null);

  const visibles = useMemo(() => {
    const q = consulta.toLowerCase();
    return filas.filter((f) => {
      if (!verRetirados && !f.activo) return false;
      if (estado && estados?.de(f) !== estado) return false;
      if (soloAlerta && !(alertas?.(f).length ?? 0)) return false;
      return !q || texto(f).toLowerCase().includes(q);
    });
  }, [filas, consulta, estado, soloAlerta, verRetirados, estados, alertas, texto]);

  const hayFiltros = Boolean(consulta || estado || soloAlerta || verRetirados);

  async function cambiarActivo(f: T, activo: boolean) {
    setOcupado(true);
    setError('');
    try {
      await editarInventario(recurso.id, f.id, { activo });
      setARetirar(null);
      onCambio();
    } catch (e) {
      setError(mensajeDe(e));
      setARetirar(null);
    } finally {
      setOcupado(false);
    }
  }

  async function exportar() {
    try {
      await exportarExcel(recurso, visibles as unknown as Record<string, unknown>[], extrasExcel);
    } catch (e) {
      setError(mensajeDe(e));
    }
  }

  return (
    <section className="inv-vista">
      <div className="filtros inv-barra">
        <div className="campo filtros__buscar">
          <label htmlFor={`b-${recurso.id}`}>Buscar</label>
          <input id={`b-${recurso.id}`} type="search" value={busqueda} onChange={(e) => escribirTexto(e.target.value)} placeholder={`Buscar en ${recurso.nombre.toLowerCase()}...`} />
        </div>
        {estados && (
          <div className="campo">
            <label htmlFor={`e-${recurso.id}`}>Estado</label>
            <select id={`e-${recurso.id}`} value={estado} onChange={(e) => cambiar('estado', e.target.value, '')}>
              <option value="">Todos</option>
              {estados.opciones.map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
        )}
        {alertas && (
          <label className="filtros__check">
            <input type="checkbox" checked={soloAlerta} onChange={(e) => cambiar('alerta', e.target.checked ? '1' : '', '')} /> Solo con alerta
          </label>
        )}
        <label className="filtros__check">
          <input type="checkbox" checked={verRetirados} onChange={(e) => cambiar('retirados', e.target.checked ? '1' : '', '')} /> Ver retirados
        </label>
        {hayFiltros && <BotonLimpiar onClick={() => limpiar(['q', 'estado', 'alerta', 'retirados'])} />}
        <div className="inv-vista__acciones">
        <button type="button" onClick={() => setEditando({ fila: null })}>
          + Agregar {recurso.nombreSingular}
        </button>
        <button type="button" className="btn-secundario" onClick={() => selector.current?.click()}>
          Cargar Excel
        </button>
        <button type="button" className="btn-secundario" onClick={exportar} disabled={visibles.length === 0}>
          Exportar Excel
        </button>
        <input
          ref={selector}
          type="file"
          accept=".xlsx"
          hidden
          onChange={(e) => {
            setArchivo(e.target.files?.[0] ?? null);
            e.target.value = ''; // permite elegir el mismo archivo otra vez
          }}
        />
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      <p className="aviso">{visibles.length} de {filas.length} registros</p>

      <div className="inv-tabla__marco">
        <table className="inv-tabla">
          <thead>
            <tr>
              {columnas.map((c) => <th key={c.titulo} className={c.derecha ? 'inv-tabla__der' : ''}>{c.titulo}</th>)}
              {alertas && <th>Alertas</th>}
              <th aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {visibles.map((f) => (
              <tr key={f.id} className={f.activo ? '' : 'inv-tabla__retirada'}>
                {columnas.map((c) => {
                  const v = c.celda(f);
                  return (
                    <td key={c.titulo} className={`${c.derecha ? 'inv-tabla__der' : ''}${c.recortar ? ' inv-tabla__corta' : ''}`} title={c.recortar && typeof v === 'string' ? v : undefined}>{v}</td>
                  );
                })}
                {alertas && (
                  <td>{alertas(f).map((a) => <span key={a} className="inv-alerta">{a}</span>)}</td>
                )}
                <td className="inv-tabla__acciones">
                  <button type="button" className="btn-secundario" onClick={() => setEditando({ fila: f })}>Editar</button>
                  {f.activo ? (
                    <button type="button" className="btn-secundario" onClick={() => setARetirar(f)}>Retirar</button>
                  ) : (
                    <button type="button" className="btn-secundario" onClick={() => cambiarActivo(f, true)} disabled={ocupado}>Reactivar</button>
                  )}
                </td>
              </tr>
            ))}
            {visibles.length === 0 && (
              <tr><td colSpan={columnas.length + 2} className="inv-tabla__vacia">No hay registros con estos filtros.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <FormularioInventario
        recurso={recurso}
        fila={editando?.fila as unknown as Record<string, unknown> | null}
        abierto={!!editando}
        opciones={opciones}
        existentes={filas as unknown as Record<string, unknown>[]}
        onCerrar={() => setEditando(null)}
        onGuardado={() => { setEditando(null); onCambio(); }}
      />
      <DialogoConfirmacion
        abierto={!!aRetirar}
        titulo={`Retirar ${recurso.nombreSingular}`}
        mensaje={aRetirar ? `¿Retirar "${nombreDe(aRetirar)}" del inventario? No se borra: queda oculto, en el historial, y se puede reactivar.` : ''}
        textoConfirmar="Retirar"
        ocupado={ocupado}
        onConfirmar={() => aRetirar && cambiarActivo(aRetirar, false)}
        onCancelar={() => setARetirar(null)}
      />
      <DialogoImportar
        recurso={recurso}
        archivo={archivo}
        onCerrar={() => setArchivo(null)}
        onAplicado={() => { setArchivo(null); onCambio(); }}
      />
    </section>
  );
}

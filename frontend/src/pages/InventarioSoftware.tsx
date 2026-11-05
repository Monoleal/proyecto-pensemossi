import { useMemo, useState } from 'react';
import PaginaInventario from '../components/inventario/PaginaInventario';
import { SelectorPeriodo, TableroSoftware } from '../components/inventario/Tableros';
import VistaRecurso from '../components/inventario/VistaRecurso';
import { useInventario } from '../hooks/useInventario';
import type { CatalogoInv, LicenciaInv, UsuarioInv } from '../types/inventario';
import { etiquetaMes } from '../utils/fechas';
import { calcularLicencias, costoLicencias, fechaCorta, resumenSoftware, usd, type LicenciaCalc } from '../utils/inventario';

type Datos = { equipos: never[]; licencias: LicenciaInv[]; usuarios: UsuarioInv[]; catalogo: CatalogoInv[] };
const TIPO: Record<string, string> = { pago: 'De pago', gratuita: 'Gratuita', prueba: 'Prueba', sin_costo: 'Sin costo registrado', sin_licencia: 'Sin licencia' };

export default function InventarioSoftware() {
  const { esquema, recurso, opciones, datos, eventos, cargando, error, recargar } =
    useInventario<Datos>(['licencias', 'catalogo', 'usuarios'], 'software');
  const calculadas = useMemo(() => calcularLicencias(datos.licencias ?? []), [datos.licencias]);
  const resumen = useMemo(() => resumenSoftware(calculadas, datos.usuarios ?? [], datos.catalogo ?? []), [calculadas, datos.usuarios, datos.catalogo]);
  const [mes, setMes] = useState<string | null>(null); // null = total acumulado
  const costo = useMemo(() => costoLicencias(calculadas, mes), [calculadas, mes]);
  const defLic = recurso('licencias');
  const defCat = recurso('catalogo');

  return (
    <PaginaInventario
      ambito="software"
      titulo="Inventario · Software"
      descripcion="Licencias que la compañía paga y mantiene (valores en USD)."
      pestanas={[{ id: 'tablero', etiqueta: 'Tablero' }, { id: 'licencias', etiqueta: 'Licencias asignadas' }, { id: 'catalogo', etiqueta: 'Catálogo' }]}
      cargando={cargando} error={error} eventos={eventos} esquema={esquema}
    >
      {(vista) => {
        if (vista === 'tablero')
          return (
            <>
              <SelectorPeriodo mes={mes} onCambio={setMes} />
              <TableroSoftware r={resumen} costoTotal={costo} etiquetaCosto={mes ? `Costo de ${etiquetaMes(mes)}` : 'Costo total'} />
            </>
          );
        if (vista === 'catalogo' && defCat)
          return (
            <VistaRecurso<CatalogoInv>
              recurso={defCat} filas={datos.catalogo ?? []} opciones={opciones} onCambio={recargar}
              texto={(c) => `${c.codigo} ${c.nombre}`} nombreDe={(c) => c.nombre}
              columnas={[
                { titulo: 'Código', celda: (c) => c.codigo },
                { titulo: 'Licencia', recortar: true, celda: (c) => <b>{c.nombre}</b> },
                { titulo: 'Tipo', celda: (c) => TIPO[c.tipo] ?? c.tipo },
                { titulo: 'Valor mensual', derecha: true, celda: (c) => (c.valor_mensual === null ? '—' : usd(c.valor_mensual)) },
              ]}
            />
          );
        return defLic && (
          <VistaRecurso<LicenciaCalc>
            recurso={defLic} filas={calculadas} opciones={opciones} onCambio={recargar}
            texto={(l) => `${l.usuario?.nombre ?? ''} ${l.usuario?.codigo ?? ''} ${l.usuario?.correo ?? ''} ${l.licencia?.nombre ?? ''}`}
            nombreDe={(l) => `${l.usuario?.nombre ?? '?'} · ${l.licencia?.nombre ?? '?'}`}
            estados={{ opciones: ['Activa', 'Persona inactiva', 'Terminada'], de: (l) => l.estado }}
            alertas={(l) => l.alertas}
            extrasExcel={[
              { titulo: 'Estado (calculado)', valor: (f) => (f as unknown as LicenciaCalc).estado },
              { titulo: 'Meses cobrados (calculado)', valor: (f) => (f as unknown as LicenciaCalc).meses },
              { titulo: 'Costo acumulado USD (calculado)', valor: (f) => (f as unknown as LicenciaCalc).costo },
            ]}
            columnas={[
              { titulo: 'Persona', celda: (l) => (l.usuario ? <><b>{l.usuario.nombre}</b> <span className="aviso">{l.usuario.codigo}</span></> : '—') },
              { titulo: 'Licencia', recortar: true, celda: (l) => l.licencia?.nombre ?? '—' },
              { titulo: 'Asignación', celda: (l) => fechaCorta(l.fecha_asignacion) },
              { titulo: 'Fin', celda: (l) => fechaCorta(l.fecha_fin) },
              { titulo: 'Estado', celda: (l) => l.estado },
              { titulo: 'Valor mensual', derecha: true, celda: (l) => usd(l.valor) },
              { titulo: 'Meses', derecha: true, celda: (l) => l.meses },
              { titulo: 'Costo acumulado', derecha: true, celda: (l) => usd(l.costo) },
            ]}
          />
        );
      }}
    </PaginaInventario>
  );
}

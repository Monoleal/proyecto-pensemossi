import { useMemo, useState } from 'react';
import PaginaInventario from '../components/inventario/PaginaInventario';
import { SelectorPeriodo, TableroHardware } from '../components/inventario/Tableros';
import VistaRecurso from '../components/inventario/VistaRecurso';
import { useInventario } from '../hooks/useInventario';
import type { EquipoInv } from '../types/inventario';
import { etiquetaMes } from '../utils/fechas';
import { calcularEquipos, cop, costoEquipos, fechaCorta, resumenHardware, type EquipoCalc } from '../utils/inventario';

type Datos = { equipos: EquipoInv[]; licencias: never[]; usuarios: never[]; catalogo: never[] };

export default function InventarioHardware() {
  const { esquema, recurso, opciones, datos, eventos, cargando, error, recargar } = useInventario<Datos>(['equipos'], 'hardware');
  const calculados = useMemo(() => calcularEquipos(datos.equipos ?? []), [datos.equipos]);
  const resumen = useMemo(() => resumenHardware(calculados), [calculados]);
  const [mes, setMes] = useState<string | null>(null); // null = total acumulado
  const costo = useMemo(() => costoEquipos(calculados, mes), [calculados, mes]);
  const def = recurso('equipos');

  return (
    <PaginaInventario
      ambito="hardware"
      titulo="Inventario · Hardware"
      descripcion="Equipos alquilados por la compañía: costos, estado y alertas."
      pestanas={[{ id: 'tablero', etiqueta: 'Tablero' }, { id: 'equipos', etiqueta: 'Equipos' }]}
      cargando={cargando} error={error} eventos={eventos} esquema={esquema}
    >
      {(vista) =>
        vista === 'tablero' ? (
          <>
            <SelectorPeriodo mes={mes} onCambio={setMes} />
            <TableroHardware r={resumen} costoTotal={costo} etiquetaCosto={mes ? `Costo de ${etiquetaMes(mes)}` : 'Costo total'} />
          </>
        ) : def && (
          <VistaRecurso<EquipoCalc>
            recurso={def}
            filas={calculados}
            opciones={opciones}
            onCambio={recargar}
            texto={(e) => `${e.serial} ${e.proveedor ?? ''} ${e.usuario?.nombre ?? ''} ${e.usuario?.codigo ?? ''} ${e.descripcion ?? ''} ${e.sistema_operativo ?? ''}`}
            nombreDe={(e) => e.serial}
            estados={{ opciones: ['Vigente', 'Cambiado', 'Retirado', 'Devuelto'], de: (e) => e.estado }}
            alertas={(e) => e.alertas}
            extrasExcel={[
              { titulo: 'Estado (calculado)', valor: (f) => (f as unknown as EquipoCalc).estado },
              { titulo: 'Meses cobrados (calculado)', valor: (f) => (f as unknown as EquipoCalc).meses },
              { titulo: 'Pagado acumulado (calculado)', valor: (f) => (f as unknown as EquipoCalc).pagado },
            ]}
            columnas={[
              { titulo: 'Serial', celda: (e) => <b>{e.serial}</b> },
              { titulo: 'Proveedor', celda: (e) => e.proveedor ?? '—' },
              { titulo: 'Usuario', celda: (e) => (e.usuario ? `${e.usuario.nombre} (${e.usuario.codigo})` : '—') },
              { titulo: 'Descripción', recortar: true, celda: (e) => e.descripcion ?? '—' },
              { titulo: 'SO', celda: (e) => e.sistema_operativo ?? '—' },
              { titulo: 'Instalación', celda: (e) => fechaCorta(e.fecha_instalacion) },
              { titulo: 'Estado', celda: (e) => e.estado },
              { titulo: 'Tarifa mensual', derecha: true, celda: (e) => (e.tarifa_mensual === null ? '—' : cop(e.tarifa_mensual)) },
              { titulo: 'Meses', derecha: true, celda: (e) => e.meses },
              { titulo: 'Pagado', derecha: true, celda: (e) => cop(e.pagado) },
            ]}
          />
        )
      }
    </PaginaInventario>
  );
}

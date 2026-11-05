import { useMemo } from 'react';
import PaginaInventario from '../components/inventario/PaginaInventario';
import VistaRecurso from '../components/inventario/VistaRecurso';
import { useInventario } from '../hooks/useInventario';
import type { UsuarioInv } from '../types/inventario';
import { CabeceraAlertas, Kpi, KpiAlerta } from '../components/inventario/Tableros';
import { alertasUsuarios, fechaCorta, usuarioActivo } from '../utils/inventario';

type Datos = { equipos: never[]; licencias: never[]; usuarios: UsuarioInv[]; catalogo: never[] };
type UsuarioVista = UsuarioInv & { estado: 'Activo' | 'Inactivo' };

export default function InventarioUsuarios() {
  const { esquema, recurso, opciones, datos, eventos, cargando, error, recargar } = useInventario<Datos>(['usuarios'], 'usuarios');
  const filas = useMemo<UsuarioVista[]>(
    () => (datos.usuarios ?? []).map((u) => ({ ...u, estado: usuarioActivo(u.fecha_retiro) ? 'Activo' : 'Inactivo' })),
    [datos.usuarios]
  );
  const alertas = useMemo(() => alertasUsuarios(datos.usuarios ?? []), [datos.usuarios]);
  const resumen = useMemo(() => {
    const activos = filas.filter((u) => u.activo);
    return {
      total: activos.length,
      personas: activos.filter((u) => u.tipo_cuenta === 'persona').length,
      areas: activos.filter((u) => u.tipo_cuenta === 'area').length,
      inactivos: activos.filter((u) => u.estado === 'Inactivo').length,
    };
  }, [filas]);
  const def = recurso('usuarios');

  return (
    <PaginaInventario
      ambito="usuarios"
      titulo="Inventario · Usuarios"
      descripcion="Personas y cuentas de área a las que se asignan equipos y licencias. Es la base de Hardware y Software."
      cargando={cargando} error={error} eventos={eventos} esquema={esquema}
    >
      {() => def && (
        <>
        <div className="kpis kpis--compactos">
          <Kpi valor={String(resumen.total)} etiqueta="Total de usuarios" detalle={`${resumen.personas} personas · ${resumen.areas} cuentas de área · ${resumen.inactivos} inactivos`} />
          <KpiAlerta valor={alertas.length} etiqueta="Contratos por vencer (30 días)" destino="alertas-usuarios" />
        </div>
        <VistaRecurso<UsuarioVista>
          recurso={def} filas={filas} opciones={opciones} onCambio={recargar}
          texto={(u) => `${u.codigo} ${u.nombre} ${u.correo ?? ''} ${u.cargo ?? ''}`}
          nombreDe={(u) => u.nombre}
          estados={{ opciones: ['Activo', 'Inactivo'], de: (u) => u.estado }}
          columnas={[
            { titulo: 'Código', celda: (u) => u.codigo },
            { titulo: 'Nombre', celda: (u) => <b>{u.nombre}</b> },
            { titulo: 'Correo', recortar: true, celda: (u) => u.correo ?? '—' },
            { titulo: 'Cargo', recortar: true, celda: (u) => u.cargo ?? '—' },
            { titulo: 'Tipo', celda: (u) => (u.tipo_cuenta === 'area' ? 'Cuenta de área' : 'Persona') },
            { titulo: 'Fin de contrato', celda: (u) => fechaCorta(u.fecha_retiro) },
            { titulo: 'Estado', celda: (u) => u.estado },
          ]}
        />
        <section className="grafico alertas" id="alertas-usuarios" tabIndex={-1}>
          <CabeceraAlertas />
          {alertas.length === 0 ? <p className="aviso">Ningún contrato vence en los próximos 30 días.</p> : (
            <ul className="inv-alertas">
              {alertas.map((a) => (
                <li key={a.usuario.id}>
                  <span className="inv-alerta">{a.dias === 0 ? 'Vence hoy' : `Vence en ${a.dias} ${a.dias === 1 ? 'día' : 'días'}`}</span>{' '}
                  {a.usuario.nombre} ({a.usuario.codigo}) · fin de contrato {fechaCorta(a.usuario.fecha_retiro)}
                </li>
              ))}
            </ul>
          )}
        </section>
        </>
      )}
    </PaginaInventario>
  );
}

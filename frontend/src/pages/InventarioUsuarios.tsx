import { useMemo } from 'react';
import PaginaInventario from '../components/inventario/PaginaInventario';
import VistaRecurso from '../components/inventario/VistaRecurso';
import { useInventario } from '../hooks/useInventario';
import type { UsuarioInv } from '../types/inventario';
import { fechaCorta, usuarioActivo } from '../utils/inventario';

type Datos = { equipos: never[]; licencias: never[]; usuarios: UsuarioInv[]; catalogo: never[] };
type UsuarioVista = UsuarioInv & { estado: 'Activo' | 'Inactivo' };

export default function InventarioUsuarios() {
  const { esquema, recurso, opciones, datos, eventos, cargando, error, recargar } = useInventario<Datos>(['usuarios'], 'usuarios');
  const filas = useMemo<UsuarioVista[]>(
    () => (datos.usuarios ?? []).map((u) => ({ ...u, estado: usuarioActivo(u.fecha_retiro) ? 'Activo' : 'Inactivo' })),
    [datos.usuarios]
  );
  const def = recurso('usuarios');

  return (
    <PaginaInventario
      titulo="Inventario · Usuarios"
      descripcion="Personas y cuentas de área a las que se asignan equipos y licencias. Es la base de Hardware y Software."
      cargando={cargando} error={error} eventos={eventos} esquema={esquema}
    >
      {() => def && (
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
      )}
    </PaginaInventario>
  );
}

// Casos I-07..I-13: cálculos de costos, estados y alertas del Inventario (funciones puras).
import { describe, it, expect } from 'vitest';
import {
  alertasUsuarios,
  aDia,
  calcularEquipos,
  calcularLicencias,
  costoEquipos,
  costoLicencias,
  fechaCorta,
  mesesCobrados,
  usuarioActivo,
  type Dia,
} from '../src/utils/inventario';
import type { EquipoInv, LicenciaInv, UsuarioInv } from '../src/types/inventario';

const HOY: Dia = { y: 2026, m: 11, d: 11 };

const usuario = (retiro: string | null = null) => ({ id: 1, codigo: 'PSI-001', nombre: 'Ana', correo: 'a@x.com', fecha_retiro: retiro, activo: true });
const equipo = (o: Partial<EquipoInv> = {}): EquipoInv => ({
  id: 1, serial: 'SN-1', proveedor: 'Prov', usuario_id: null, descripcion: null, generacion: null, disco: null,
  sistema_operativo: null, tarifa_mensual: 100000, fecha_instalacion: '2026-09-20', fecha_cambio: null,
  fecha_retiro: null, fecha_devolucion: null, observaciones: null, activo: true, usuario: null, ...o,
});
const licencia = (o: Partial<LicenciaInv> = {}, retiro: string | null = null, valor = 10): LicenciaInv => ({
  id: 1, usuario_id: 1, licencia_id: 1, fecha_asignacion: '2026-08-01', fecha_fin: null, observaciones: null,
  activo: true, usuario: usuario(retiro),
  licencia: { id: 1, codigo: 'LPSi-001', nombre: 'Office', tipo: 'pago', valor_mensual: valor }, ...o,
});

describe('I-07 Meses cobrados y pagado (mes iniciado = mes cobrado)', () => {
  it('20/09 → 03/11 = 3 meses', () => {
    expect(mesesCobrados(aDia('2026-09-20'), aDia('2026-11-03'))).toBe(3);
  });
  it('mismo día = 1 mes; fin antes de inicio o fechas vacías = 0', () => {
    expect(mesesCobrados(aDia('2026-09-20'), aDia('2026-09-20'))).toBe(1);
    expect(mesesCobrados(aDia('2026-09-20'), aDia('2026-09-19'))).toBe(0);
    expect(mesesCobrados(null, aDia('2026-09-19'))).toBe(0);
  });
  it('cruce de año: 15/12/2025 → 02/01/2026 = 2 meses', () => {
    expect(mesesCobrados(aDia('2025-12-15'), aDia('2026-01-02'))).toBe(2);
  });
  it('equipo retirado: pagado = tarifa × 3', () => {
    const [e] = calcularEquipos([equipo({ fecha_retiro: '2026-11-03' })], HOY);
    expect(e.meses).toBe(3);
    expect(e.pagado).toBe(300000);
  });
  it('equipo vigente cuenta hasta el mes actual', () => {
    const [e] = calcularEquipos([equipo()], HOY);
    expect(e.meses).toBe(3);
    expect(e.pagado).toBe(300000);
    // al cambiar de mes sube uno
    const [e2] = calcularEquipos([equipo()], { y: 2026, m: 12, d: 1 });
    expect(e2.meses).toBe(4);
  });
  it('equipo sin tarifa: pagado 0, no falla', () => {
    const [e] = calcularEquipos([equipo({ tarifa_mensual: null })], HOY);
    expect(e.pagado).toBe(0);
  });
  it('equipo sin fecha de instalación: 0 meses', () => {
    const [e] = calcularEquipos([equipo({ fecha_instalacion: null })], HOY);
    expect(e.meses).toBe(0);
  });
});

describe('I-08 Estado del equipo (prioridad: Devuelto > Retirado > Cambiado > Vigente)', () => {
  const estado = (o: Partial<EquipoInv>) => calcularEquipos([equipo(o)], HOY)[0].estado;
  it('cada caso', () => {
    expect(estado({})).toBe('Vigente');
    expect(estado({ fecha_cambio: '2026-10-01' })).toBe('Cambiado');
    expect(estado({ fecha_cambio: '2026-10-01', fecha_retiro: '2026-10-05' })).toBe('Retirado');
    expect(estado({ fecha_cambio: '2026-10-01', fecha_retiro: '2026-10-05', fecha_devolucion: '2026-10-06' })).toBe('Devuelto');
    expect(estado({ fecha_devolucion: '2026-10-06' })).toBe('Devuelto');
  });
});

describe('I-09 Licencia que se cierra sola', () => {
  it('persona retirada → «Persona inactiva», cobra hasta el mes del retiro; costo = USD × meses', () => {
    const [l] = calcularLicencias([licencia({}, '2026-10-15')], HOY);
    expect(l.estado).toBe('Persona inactiva');
    expect(l.meses).toBe(3); // ago, sep, oct
    expect(l.costo).toBe(30);
  });
  it('fecha fin pasada → «Terminada»', () => {
    const [l] = calcularLicencias([licencia({ fecha_fin: '2026-10-31' })], HOY);
    expect(l.estado).toBe('Terminada');
    expect(l.meses).toBe(3);
    expect(l.venceEn).toBeNull();
  });
  it('la fecha fin igual a hoy ya la termina', () => {
    expect(calcularLicencias([licencia({ fecha_fin: '2026-11-11' })], HOY)[0].estado).toBe('Terminada');
  });
  it('licencia activa sin cierres sigue sumando hasta hoy', () => {
    const [l] = calcularLicencias([licencia()], HOY);
    expect(l.estado).toBe('Activa');
    expect(l.meses).toBe(4); // ago, sep, oct, nov
    expect(l.costo).toBe(40);
    expect(l.venceEn).toBeNull();
  });
  it('retiro que ocurre hoy aún es «Activa» (se cierra mañana)', () => {
    expect(calcularLicencias([licencia({}, '2026-11-11')], HOY)[0].estado).toBe('Activa');
    expect(usuarioActivo('2026-11-11', HOY)).toBe(true);
    expect(usuarioActivo('2026-11-10', HOY)).toBe(false);
    expect(usuarioActivo(null, HOY)).toBe(true);
  });
  it('licencia sin valor en el catálogo cuesta 0', () => {
    const l0 = licencia();
    l0.licencia = null;
    expect(calcularLicencias([l0], HOY)[0].costo).toBe(0);
  });
});

describe('I-10 Costo por período', () => {
  const eq = calcularEquipos([equipo({ fecha_retiro: '2026-11-03' })], HOY);
  it('Total = lo acumulado', () => {
    expect(costoEquipos(eq, null)).toBe(300000);
  });
  it('un mes concreto suma solo si se cobró ese mes', () => {
    expect(costoEquipos(eq, '2026-08')).toBe(0); // antes de instalarse
    expect(costoEquipos(eq, '2026-09')).toBe(100000); // mes iniciado = mes cobrado
    expect(costoEquipos(eq, '2026-10')).toBe(100000);
    expect(costoEquipos(eq, '2026-11')).toBe(100000); // mes del retiro
    expect(costoEquipos(eq, '2026-12')).toBe(0); // después del retiro
  });
  it('la suma de los meses coincide con el total', () => {
    const suma = ['2026-09', '2026-10', '2026-11'].reduce((s, m) => s + costoEquipos(eq, m), 0);
    expect(suma).toBe(costoEquipos(eq, null));
  });
  it('un equipo retirado (activo = false) no suma', () => {
    const baja = calcularEquipos([equipo({ activo: false })], HOY);
    expect(costoEquipos(baja, null)).toBe(0);
    expect(costoEquipos(baja, '2026-10')).toBe(0);
  });
  it('licencias por mes', () => {
    const l = calcularLicencias([licencia({}, '2026-10-15')], HOY);
    expect(costoLicencias(l, '2026-10')).toBe(10);
    expect(costoLicencias(l, '2026-11')).toBe(0);
    expect(costoLicencias(l, null)).toBe(30);
  });
});

describe('I-11 Alertas de Hardware', () => {
  it('usuario inactivo con equipo vigente y equipo sin tarifa', () => {
    const [a] = calcularEquipos([equipo({ usuario: usuario('2026-10-01'), tarifa_mensual: null })], HOY);
    expect(a.alertas).toContain('Usuario inactivo con equipo vigente');
    expect(a.alertas).toContain('Falta tarifa');
  });
  it('serial duplicado vigente', () => {
    const lista = calcularEquipos([equipo({ id: 1 }), equipo({ id: 2, serial: 'sn-1' })], HOY);
    expect(lista.every((e) => e.alertas.includes('Serial duplicado vigente'))).toBe(true);
  });
  it('equipo retirado o dado de baja no genera alertas', () => {
    expect(calcularEquipos([equipo({ fecha_retiro: '2026-10-01', tarifa_mensual: null })], HOY)[0].alertas).toEqual([]);
    expect(calcularEquipos([equipo({ activo: false, tarifa_mensual: null })], HOY)[0].alertas).toEqual([]);
  });
});

describe('I-12 Alertas de Software', () => {
  it('persona inactiva con licencia sin cerrar', () => {
    expect(calcularLicencias([licencia({}, '2026-10-15')], HOY)[0].alertas).toContain('Persona inactiva con licencia sin cerrar');
  });
  it('licencia sin fecha de asignación', () => {
    expect(calcularLicencias([licencia({ fecha_asignacion: null })], HOY)[0].alertas).toContain('Falta fecha de asignación');
  });
  it('vence en 30 días o menos (y 31 no)', () => {
    const l30 = calcularLicencias([licencia({ fecha_fin: '2026-12-11' })], HOY)[0]; // 30 días
    const l31 = calcularLicencias([licencia({ fecha_fin: '2026-12-12' })], HOY)[0];
    expect(l30.venceEn).toBe(30);
    expect(l30.alertas).toContain('Vence en 30 días o menos');
    expect(l31.alertas).not.toContain('Vence en 30 días o menos');
  });
  it('toma el cierre más cercano entre fecha fin y retiro', () => {
    const l = calcularLicencias([licencia({ fecha_fin: '2026-12-20' }, '2026-11-20')], HOY)[0];
    expect(l.venceEn).toBe(9);
  });
});

describe('I-13 Contratos por vencer', () => {
  const u = (id: number, retiro: string | null, activo = true): UsuarioInv => ({
    id, codigo: `PSI-00${id}`, nombre: `U${id}`, correo: null, cargo: null, tipo_cuenta: 'persona', fecha_retiro: retiro, observaciones: null, activo,
  });
  it('ordena por cercanía, distingue «vence hoy» y excluye pasados, lejanos e inactivos', () => {
    const r = alertasUsuarios(
      [u(1, '2026-12-01'), u(2, '2026-11-11'), u(3, '2026-11-01'), u(4, '2027-03-01'), u(5, null), u(6, '2026-11-20', false), u(7, '2026-12-11'), u(8, '2026-12-12')],
      HOY
    );
    expect(r.map((x) => x.usuario.id)).toEqual([2, 1, 7]);
    expect(r[0].dias).toBe(0);
    expect(r[2].dias).toBe(30);
  });
});

describe('Formato de fechas (I-19)', () => {
  it('dd/mm/aaaa y guion para vacío', () => {
    expect(fechaCorta('2026-09-05')).toBe('05/09/2026');
    expect(fechaCorta(null)).toBe('—');
  });
});

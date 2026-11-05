import type { CatalogoInv, EquipoInv, LicenciaInv, UsuarioInv } from '../types/inventario';

// ---------- Fechas (siempre en hora local, formato AAAA-MM-DD como llegan de la base) ----------
export interface Dia {
  y: number;
  m: number; // 1-12
  d: number;
}
export function aDia(iso: string | null | undefined): Dia | null {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return y && m && d ? { y, m, d } : null;
}
export const hoyDia = (): Dia => {
  const n = new Date();
  return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() };
};
const clave = (x: Dia) => x.y * 10000 + x.m * 100 + x.d;
export const antes = (a: Dia, b: Dia) => clave(a) < clave(b);
const menor = (a: Dia, b: Dia) => (antes(b, a) ? b : a);
const enDias = (a: Dia, b: Dia) => Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000);

// Regla acordada: "mes iniciado = mes cobrado". Se cuentan completos el mes de inicio y el de fin.
export function mesesCobrados(inicio: Dia | null, fin: Dia | null): number {
  if (!inicio || !fin || antes(fin, inicio)) return 0;
  return (fin.y - inicio.y) * 12 + (fin.m - inicio.m) + 1;
}

// Una persona está activa si no tiene fecha de retiro o esa fecha todavía no llega
export function usuarioActivo(retiro: string | null | undefined, hoy: Dia = hoyDia()): boolean {
  const r = aDia(retiro);
  return !r || !antes(r, hoy);
}

// ---------- Formatos ----------
export const cop = (n: number) => n.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
export const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const fechaCorta = (iso: string | null | undefined) => {
  const d = aDia(iso);
  return d ? `${String(d.d).padStart(2, '0')}/${String(d.m).padStart(2, '0')}/${d.y}` : '—';
};

// ---------- Equipos ----------
export type EstadoEquipo = 'Vigente' | 'Cambiado' | 'Retirado' | 'Devuelto';
export interface EquipoCalc extends EquipoInv {
  inicioCobro: Dia | null;
  finCobro: Dia;
  estado: EstadoEquipo;
  meses: number;
  pagado: number;
  alertas: string[];
}

export function calcularEquipos(equipos: EquipoInv[], hoy: Dia = hoyDia()): EquipoCalc[] {
  const vigentesPorSerial = new Map<string, number>();
  const estadoDe = (e: EquipoInv): EstadoEquipo =>
    e.fecha_devolucion ? 'Devuelto' : e.fecha_retiro ? 'Retirado' : e.fecha_cambio ? 'Cambiado' : 'Vigente';
  for (const e of equipos)
    if (e.activo && estadoDe(e) === 'Vigente')
      vigentesPorSerial.set(e.serial.toLowerCase(), (vigentesPorSerial.get(e.serial.toLowerCase()) ?? 0) + 1);

  return equipos.map((e) => {
    const estado = estadoDe(e);
    const fin = aDia(e.fecha_retiro) ?? aDia(e.fecha_cambio) ?? hoy;
    const meses = mesesCobrados(aDia(e.fecha_instalacion), fin);
    const alertas: string[] = [];
    if (e.activo && estado === 'Vigente') {
      if (e.usuario && !usuarioActivo(e.usuario.fecha_retiro, hoy)) alertas.push('Usuario inactivo con equipo vigente');
      if ((vigentesPorSerial.get(e.serial.toLowerCase()) ?? 0) > 1) alertas.push('Serial duplicado vigente');
      if (e.tarifa_mensual === null) alertas.push('Falta tarifa');
    }
    return { ...e, inicioCobro: aDia(e.fecha_instalacion), finCobro: fin, estado, meses, pagado: (e.tarifa_mensual ?? 0) * meses, alertas };
  });
}

export interface ResumenHardware {
  equipos: number;
  vigentes: number;
  costoMensual: number;
  pagado: number;
  sinTarifa: number;
  porProveedor: { etiqueta: string; valor: number }[];
  porSistema: { etiqueta: string; valor: number }[];
  porGeneracion: { etiqueta: string; valor: number }[];
  costoPorProveedor: { etiqueta: string; valor: number }[];
  alertas: { equipo: EquipoCalc; texto: string }[];
}

function contar<T>(items: T[], f: (x: T) => string | null | undefined): { etiqueta: string; valor: number }[] {
  const m = new Map<string, number>();
  for (const i of items) {
    const k = f(i)?.trim() || 'Sin dato';
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m].map(([etiqueta, valor]) => ({ etiqueta, valor })).sort((a, b) => b.valor - a.valor);
}

export function resumenHardware(calculados: EquipoCalc[]): ResumenHardware {
  const activos = calculados.filter((e) => e.activo);
  const vigentes = activos.filter((e) => e.estado === 'Vigente');
  const costo = new Map<string, number>();
  for (const e of vigentes) costo.set(e.proveedor?.trim() || 'Sin dato', (costo.get(e.proveedor?.trim() || 'Sin dato') ?? 0) + (e.tarifa_mensual ?? 0));
  return {
    equipos: activos.length,
    vigentes: vigentes.length,
    costoMensual: vigentes.reduce((s, e) => s + (e.tarifa_mensual ?? 0), 0),
    pagado: activos.reduce((s, e) => s + e.pagado, 0),
    sinTarifa: vigentes.filter((e) => e.tarifa_mensual === null).length,
    porProveedor: contar(vigentes, (e) => e.proveedor),
    porSistema: contar(vigentes, (e) => e.sistema_operativo),
    porGeneracion: contar(vigentes, (e) => e.generacion),
    costoPorProveedor: [...costo].map(([etiqueta, valor]) => ({ etiqueta, valor })).sort((a, b) => b.valor - a.valor),
    alertas: activos.flatMap((e) => e.alertas.map((texto) => ({ equipo: e, texto }))),
  };
}

// ---------- Licencias ----------
export type EstadoLicencia = 'Activa' | 'Persona inactiva' | 'Terminada';
export interface LicenciaCalc extends LicenciaInv {
  inicioCobro: Dia | null;
  finCobro: Dia;
  estado: EstadoLicencia;
  meses: number;
  costo: number;
  valor: number; // valor mensual de la licencia (USD)
  venceEn: number | null; // días hasta que se cierra sola (retiro de la persona o fecha fin), solo si está activa
  alertas: string[];
}

export function calcularLicencias(lics: LicenciaInv[], hoy: Dia = hoyDia()): LicenciaCalc[] {
  return lics.map((l) => {
    const fin = aDia(l.fecha_fin);
    const retiro = aDia(l.usuario?.fecha_retiro);
    const terminada = !!fin && !antes(hoy, fin); // la fecha fin ya llegó
    const inactiva = !terminada && !!retiro && antes(retiro, hoy);
    const estado: EstadoLicencia = terminada ? 'Terminada' : inactiva ? 'Persona inactiva' : 'Activa';

    let tope = hoy;
    if (fin) tope = menor(tope, fin);
    if (retiro) tope = menor(tope, retiro);
    const meses = mesesCobrados(aDia(l.fecha_asignacion), tope);
    const valor = l.licencia?.valor_mensual ?? 0;

    let venceEn: number | null = null;
    if (estado === 'Activa') {
      const cierres = [fin, retiro].filter((x): x is Dia => !!x && !antes(x, hoy));
      if (cierres.length) venceEn = enDias(hoy, cierres.reduce((a, b) => menor(a, b)));
    }
    const alertas: string[] = [];
    if (l.activo) {
      if (estado === 'Persona inactiva') alertas.push('Persona inactiva con licencia sin cerrar');
      if (estado === 'Activa' && !l.fecha_asignacion) alertas.push('Falta fecha de asignación');
      if (venceEn !== null && venceEn <= 30) alertas.push('Vence en 30 días o menos');
    }
    return { ...l, inicioCobro: aDia(l.fecha_asignacion), finCobro: tope, estado, meses, costo: valor * meses, valor, venceEn, alertas };
  });
}

export interface ResumenSoftware {
  asignaciones: number;
  activas: number;
  personasActivas: number;
  cuentasArea: number;
  costoMensual: number;
  costoAcumulado: number;
  porLicencia: { etiqueta: string; valor: number }[]; // personas por licencia (activas)
  costoPorLicencia: { etiqueta: string; valor: number }[]; // USD mensual
  alertas: { licencia: LicenciaCalc; texto: string }[];
}

export function resumenSoftware(calc: LicenciaCalc[], usuarios: UsuarioInv[], catalogo: CatalogoInv[]): ResumenSoftware {
  const hoy = hoyDia();
  const reales = calc.filter((l) => l.activo && l.licencia?.tipo !== 'sin_licencia');
  const activas = reales.filter((l) => l.estado === 'Activa');
  const costo = new Map<string, number>();
  const cuenta = new Map<string, number>();
  for (const l of activas) {
    const n = l.licencia?.nombre ?? 'Sin dato';
    cuenta.set(n, (cuenta.get(n) ?? 0) + 1);
    costo.set(n, (costo.get(n) ?? 0) + l.valor);
  }
  void catalogo;
  const uAct = usuarios.filter((u) => u.activo && u.tipo_cuenta === 'persona' && usuarioActivo(u.fecha_retiro, hoy));
  return {
    asignaciones: reales.length,
    activas: activas.length,
    personasActivas: uAct.length,
    cuentasArea: usuarios.filter((u) => u.activo && u.tipo_cuenta === 'area').length,
    costoMensual: activas.reduce((s, l) => s + l.valor, 0),
    costoAcumulado: reales.reduce((s, l) => s + l.costo, 0),
    porLicencia: [...cuenta].map(([etiqueta, valor]) => ({ etiqueta, valor })).sort((a, b) => b.valor - a.valor),
    costoPorLicencia: [...costo].map(([etiqueta, valor]) => ({ etiqueta, valor })).sort((a, b) => b.valor - a.valor),
    alertas: calc.filter((l) => l.activo).flatMap((l) => l.alertas.map((texto) => ({ licencia: l, texto }))),
  };
}

// ---------- Costo por período ----------
// mes = 'AAAA-MM' → lo que se cobró en ese mes (mes iniciado = mes cobrado). mes = null → todo lo acumulado.
const indiceMes = (d: Dia) => d.y * 12 + d.m - 1;
const mesAIndice = (mes: string) => {
  const [y, m] = mes.split('-').map(Number);
  return y * 12 + m - 1;
};
function costoPeriodo(items: { activo: boolean; inicioCobro: Dia | null; finCobro: Dia; mensual: number; total: number }[], mes: string | null): number {
  if (mes === null) return items.reduce((s, i) => s + (i.activo ? i.total : 0), 0);
  const m = mesAIndice(mes);
  return items.reduce((s, i) => (i.activo && i.inicioCobro && indiceMes(i.inicioCobro) <= m && m <= indiceMes(i.finCobro) ? s + i.mensual : s), 0);
}
export const costoEquipos = (eqs: EquipoCalc[], mes: string | null) =>
  costoPeriodo(eqs.map((e) => ({ ...e, mensual: e.tarifa_mensual ?? 0, total: e.pagado })), mes);
export const costoLicencias = (lics: LicenciaCalc[], mes: string | null) =>
  costoPeriodo(lics.map((l) => ({ ...l, mensual: l.valor, total: l.costo })), mes);

// ---------- Usuarios: contrato próximo a vencer ----------
export interface AlertaUsuario {
  usuario: UsuarioInv;
  dias: number; // días que faltan para el fin de contrato (0 = vence hoy)
}
export function alertasUsuarios(usuarios: UsuarioInv[], hoy: Dia = hoyDia(), ventana = 30): AlertaUsuario[] {
  const salida: AlertaUsuario[] = [];
  for (const u of usuarios) {
    const fin = aDia(u.fecha_retiro);
    if (!u.activo || !fin || antes(fin, hoy)) continue;
    const dias = enDias(hoy, fin);
    if (dias <= ventana) salida.push({ usuario: u, dias });
  }
  return salida.sort((a, b) => a.dias - b.dias);
}

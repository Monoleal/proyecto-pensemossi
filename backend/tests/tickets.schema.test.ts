// Casos T-01..T-04, T-12 (esquema), B-02: validaciones del servidor (zod).
import { describe, it, expect } from 'vitest';
import { procesarFormulario } from '../src/schemas/formulario.schema.js';
import {
  cambiarEstadoSchema,
  guardarBancoSchema,
  normalizarEtiqueta,
  nuevoPasoSchema,
  cambiarUrgenciaSchema,
  crearTicketSchema,
} from '../src/schemas/ticket.schema.js';

describe('T-01 Solicitud', () => {
  it('arma el título «ODS … · CW …» y no guarda urgencia', () => {
    const r = procesarFormulario('solicitud', { ods: 'ODS-1001', cw: 'CW-2002', descripcion: 'Crear usuario' });
    expect(r.titulo).toBe('ODS ODS-1001 · CW CW-2002');
    expect(r.urgencia).toBeNull();
    expect(r.descripcion).toBe('Crear usuario');
    expect(r.datos).toEqual({ ods: 'ODS-1001', cw: 'CW-2002' });
  });
});

describe('T-02 / T-03 Requerimiento e incidente', () => {
  it('el título del requerimiento es el requerimiento', () => {
    const r = procesarFormulario('requerimiento', { requerimiento: 'Acceso a SharePoint', urgencia: 'media', descripcion: 'x' });
    expect(r.titulo).toBe('Acceso a SharePoint');
    expect(r.urgencia).toBe('media');
  });
  it('el título del incidente es el incidente', () => {
    const r = procesarFormulario('incidente', { incidente: 'VPN caída', urgencia: 'alta', descripcion: 'x' });
    expect(r.titulo).toBe('VPN caída');
    expect(r.urgencia).toBe('alta');
  });
});

describe('T-04 Validaciones del formulario', () => {
  it('rechaza campos vacíos', () => {
    expect(() => procesarFormulario('solicitud', { ods: '', cw: '', descripcion: '' })).toThrow();
    expect(() => procesarFormulario('solicitud', { ods: '   ', cw: 'x', descripcion: 'x' })).toThrow();
  });
  it('rechaza ODS o CW de más de 100 caracteres (y acepta 100)', () => {
    const base = { cw: 'CW', descripcion: 'x' };
    expect(() => procesarFormulario('solicitud', { ...base, ods: 'a'.repeat(101) })).toThrow();
    expect(() => procesarFormulario('solicitud', { ...base, ods: 'a'.repeat(100) })).not.toThrow();
    expect(() => procesarFormulario('solicitud', { ods: 'x', descripcion: 'x', cw: 'a'.repeat(101) })).toThrow();
  });
  it('rechaza requerimiento o incidente de más de 150 (y acepta 150)', () => {
    const v = { urgencia: 'baja', descripcion: 'x' };
    expect(() => procesarFormulario('requerimiento', { ...v, requerimiento: 'a'.repeat(151) })).toThrow();
    expect(() => procesarFormulario('requerimiento', { ...v, requerimiento: 'a'.repeat(150) })).not.toThrow();
    expect(() => procesarFormulario('incidente', { ...v, incidente: 'a'.repeat(151) })).toThrow();
  });
  it('rechaza requerimiento/incidente sin urgencia o con urgencia inválida', () => {
    expect(() => procesarFormulario('requerimiento', { requerimiento: 'x', descripcion: 'x' })).toThrow();
    expect(() => procesarFormulario('incidente', { incidente: 'x', urgencia: 'urgentisima', descripcion: 'x' })).toThrow();
  });
  it('rechaza tipos que ya no existen', () => {
    expect(crearTicketSchema.safeParse({ tipo: 'tecnico', valores: {} }).success).toBe(false);
    expect(crearTicketSchema.safeParse({ tipo: 'administrativo', valores: {} }).success).toBe(false);
    expect(crearTicketSchema.safeParse({ tipo: 'solicitud', valores: {} }).success).toBe(true);
  });
  it('recorta espacios', () => {
    const r = procesarFormulario('solicitud', { ods: '  A  ', cw: ' B ', descripcion: ' d ' });
    expect(r.datos).toEqual({ ods: 'A', cw: 'B' });
  });
});

describe('T-12 Paso final y estados (esquema)', () => {
  it('solo permite en_proceso o finalizado', () => {
    expect(cambiarEstadoSchema.safeParse({ estado: 'asignado' }).success).toBe(false);
    expect(cambiarEstadoSchema.safeParse({ estado: 'creado' }).success).toBe(false);
    expect(cambiarEstadoSchema.safeParse({ estado: 'en_proceso' }).success).toBe(true);
  });
  it('el paso final, si viene, necesita al menos 2 caracteres y máximo 2000', () => {
    expect(cambiarEstadoSchema.safeParse({ estado: 'finalizado', paso_final: 'a' }).success).toBe(false);
    expect(cambiarEstadoSchema.safeParse({ estado: 'finalizado', paso_final: 'Se reinició el equipo' }).success).toBe(true);
    expect(cambiarEstadoSchema.safeParse({ estado: 'finalizado', paso_final: 'a'.repeat(2001) }).success).toBe(false);
  });
  it('pasos y urgencia', () => {
    expect(nuevoPasoSchema.safeParse({ detalle: ' ' }).success).toBe(false);
    expect(cambiarUrgenciaSchema.safeParse({ urgencia: 'media' }).success).toBe(true);
    expect(cambiarUrgenciaSchema.safeParse({ urgencia: 'critica' }).success).toBe(false);
  });
});

describe('B-02 Banco: resumen y etiquetas', () => {
  const ok = { resumen: 'Se reinició el servicio y volvió a funcionar', etiquetas: ['vpn'] };
  it('normaliza etiquetas: minúscula, sin tildes y sin «#»', () => {
    expect(normalizarEtiqueta('#Fallas VPN')).toBe('fallas-vpn');
    expect(normalizarEtiqueta('  #Contraseña ')).toBe('contrasena');
    expect(normalizarEtiqueta('Teléfonía_IP')).toBe('telefonia_ip');
    const r = guardarBancoSchema.parse({ ...ok, etiquetas: ['#VPN', 'Accesos Remotos'] });
    expect(r.etiquetas).toEqual(['vpn', 'accesos-remotos']);
  });
  it('elimina etiquetas repetidas', () => {
    expect(guardarBancoSchema.parse({ ...ok, etiquetas: ['VPN', '#vpn'] }).etiquetas).toEqual(['vpn']);
  });
  it('rechaza resumen de menos de 10 o más de 4000 caracteres', () => {
    expect(guardarBancoSchema.safeParse({ ...ok, resumen: 'corto' }).success).toBe(false);
    expect(guardarBancoSchema.safeParse({ ...ok, resumen: 'a'.repeat(10) }).success).toBe(true);
    expect(guardarBancoSchema.safeParse({ ...ok, resumen: 'a'.repeat(4000) }).success).toBe(true);
    expect(guardarBancoSchema.safeParse({ ...ok, resumen: 'a'.repeat(4001) }).success).toBe(false);
  });
  it('exige entre 1 y 5 etiquetas válidas', () => {
    expect(guardarBancoSchema.safeParse({ ...ok, etiquetas: [] }).success).toBe(false);
    expect(guardarBancoSchema.safeParse({ ...ok, etiquetas: ['a'] }).success).toBe(false); // 1 carácter
    expect(guardarBancoSchema.safeParse({ ...ok, etiquetas: ['aa', 'bb', 'cc', 'dd', 'ee', 'ff'] }).success).toBe(false);
    expect(guardarBancoSchema.safeParse({ ...ok, etiquetas: ['a'.repeat(31)] }).success).toBe(false);
  });
  it('finalizar es falso por defecto', () => {
    expect(guardarBancoSchema.parse(ok).finalizar).toBe(false);
  });
});

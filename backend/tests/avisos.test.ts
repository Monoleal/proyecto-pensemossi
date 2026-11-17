// Avisos: validaciones del servidor (zod) y reglas puras de estado y orden.
import { describe, it, expect } from 'vitest';
import { crearAvisoSchema, editarAvisoSchema } from '../src/schemas/aviso.schema.js';
import { estadoDe, ordenarAvisos } from '../src/services/avisos.service.js';

const manana = new Date(Date.now() + 86_400_000).toISOString();
const ayer = new Date(Date.now() - 86_400_000).toISOString();

describe('A-01 Crear aviso (esquema)', () => {
  it('acepta un aviso válido y aplica valores por defecto', () => {
    const r = crearAvisoSchema.parse({ titulo: 'Falla en Outlook', mensaje: 'Correo intermitente desde las 9:10' });
    expect(r.severidad).toBe('info');
    expect(r.servicio).toBeNull();
    expect(r.vence_en).toBeNull();
  });
  it('recorta espacios y convierte el servicio vacío en null', () => {
    const r = crearAvisoSchema.parse({ titulo: '  VPN lenta  ', mensaje: ' Estamos revisando ', severidad: 'advertencia', servicio: '   ' });
    expect(r.titulo).toBe('VPN lenta');
    expect(r.mensaje).toBe('Estamos revisando');
    expect(r.servicio).toBeNull();
  });
  it('rechaza título o mensaje cortos y textos demasiado largos', () => {
    expect(() => crearAvisoSchema.parse({ titulo: 'ab', mensaje: 'Mensaje válido' })).toThrow();
    expect(() => crearAvisoSchema.parse({ titulo: 'Título válido', mensaje: 'x'.repeat(1001) })).toThrow();
    expect(() => crearAvisoSchema.parse({ titulo: 'x'.repeat(121), mensaje: 'Mensaje válido' })).toThrow();
  });
  it('rechaza una severidad desconocida', () => {
    expect(() => crearAvisoSchema.parse({ titulo: 'Título', mensaje: 'Mensaje', severidad: 'critica' })).toThrow();
  });
  it('exige que la fecha de retiro sea futura', () => {
    expect(crearAvisoSchema.parse({ titulo: 'Título', mensaje: 'Mensaje', vence_en: manana }).vence_en).toBe(manana);
    expect(() => crearAvisoSchema.parse({ titulo: 'Título', mensaje: 'Mensaje', vence_en: ayer })).toThrow();
    expect(() => crearAvisoSchema.parse({ titulo: 'Título', mensaje: 'Mensaje', vence_en: 'mañana' })).toThrow();
  });
});

describe('A-02 Editar aviso (esquema)', () => {
  it('exige al menos un cambio', () => {
    expect(() => editarAvisoSchema.parse({})).toThrow();
  });
  it('permite quitar el retiro automático con null y cambiar solo un campo', () => {
    expect(editarAvisoSchema.parse({ vence_en: null }).vence_en).toBeNull();
    expect(editarAvisoSchema.parse({ severidad: 'falla' })).toEqual({ severidad: 'falla' });
  });
});

describe('A-03 Estado y orden', () => {
  it('un aviso resuelto, vencido o vigente tiene el estado correcto', () => {
    expect(estadoDe({ resuelto_en: ayer, vence_en: null })).toBe('resuelto');
    expect(estadoDe({ resuelto_en: ayer, vence_en: manana })).toBe('resuelto');
    expect(estadoDe({ resuelto_en: null, vence_en: ayer })).toBe('vencido');
    expect(estadoDe({ resuelto_en: null, vence_en: manana })).toBe('activo');
    expect(estadoDe({ resuelto_en: null, vence_en: null })).toBe('activo');
  });
  it('ordena por gravedad y, a igual gravedad, el más reciente primero', () => {
    const lista = [
      { id: 1, severidad: 'info' as const, creado_en: '2026-11-17T10:00:00Z' },
      { id: 2, severidad: 'falla' as const, creado_en: '2026-11-17T08:00:00Z' },
      { id: 3, severidad: 'falla' as const, creado_en: '2026-11-17T09:00:00Z' },
      { id: 4, severidad: 'advertencia' as const, creado_en: '2026-11-17T07:00:00Z' },
    ];
    expect(ordenarAvisos(lista).map((a) => a.id)).toEqual([3, 2, 4, 1]);
  });
});

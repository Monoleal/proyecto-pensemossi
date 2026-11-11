// Casos I-02, I-04, I-18: validación de altas y de filas importadas desde Excel.
import { describe, it, expect } from 'vitest';
import { RECURSOS } from '../src/config/inventario.js';
import { ESQUEMAS_CREAR, ESQUEMAS_IMPORT, importarSchema } from '../src/schemas/inventario.schema.js';

describe('I-04 Alta de equipo', () => {
  const s = ESQUEMAS_CREAR.equipos;
  it('acepta un equipo válido y convierte dd/mm/aaaa a ISO', () => {
    const r = s.parse({ serial: 'SN-1', tarifa_mensual: '150000', fecha_instalacion: '20/09/2026' }) as Record<string, unknown>;
    expect(r.fecha_instalacion).toBe('2026-09-20');
    expect(r.tarifa_mensual).toBe(150000);
  });
  it('exige serial', () => {
    expect(s.safeParse({ serial: '' }).success).toBe(false);
    expect(s.safeParse({}).success).toBe(false);
  });
  it('rechaza tarifa negativa y fechas imposibles', () => {
    expect(s.safeParse({ serial: 'x', tarifa_mensual: -1 }).success).toBe(false);
    expect(s.safeParse({ serial: 'x', fecha_instalacion: '31/02/2026' }).success).toBe(false);
    expect(s.safeParse({ serial: 'x', fecha_instalacion: 'ayer' }).success).toBe(false);
  });
  it('acepta tarifa con coma decimal y vacía como null', () => {
    expect((s.parse({ serial: 'x', tarifa_mensual: '12,5' }) as Record<string, unknown>).tarifa_mensual).toBe(12.5);
    expect((s.parse({ serial: 'x', tarifa_mensual: '' }) as Record<string, unknown>).tarifa_mensual).toBeNull();
  });
});

describe('I-02 Alta en el catálogo', () => {
  const s = ESQUEMAS_CREAR.catalogo;
  it('rechaza valor mensual negativo', () => {
    expect(s.safeParse({ nombre: 'Office', tipo: 'pago', valor_mensual: -5 }).success).toBe(false);
  });
  it('acepta el tipo por su etiqueta visible', () => {
    const r = s.parse({ nombre: 'Office', tipo: 'De pago', valor_mensual: 10 }) as Record<string, unknown>;
    expect(r.tipo).toBe('pago');
  });
  it('rechaza un tipo desconocido y nombre vacío', () => {
    expect(s.safeParse({ nombre: 'X', tipo: 'regalada' }).success).toBe(false);
    expect(s.safeParse({ nombre: '', tipo: 'pago' }).success).toBe(false);
  });
});

describe('I-18 Importación con errores', () => {
  it('rechaza más de 2000 filas y archivo sin filas', () => {
    const fila = { fila: 1, valores: {} };
    expect(importarSchema.safeParse({ filas: [] }).success).toBe(false);
    expect(importarSchema.safeParse({ filas: Array.from({ length: 2001 }, (_, i) => ({ ...fila, fila: i + 1 })) }).success).toBe(false);
    expect(importarSchema.safeParse({ filas: Array.from({ length: 2000 }, (_, i) => ({ ...fila, fila: i + 1 })) }).success).toBe(true);
  });
  it('fila de licencias: fecha inválida u obligatorio faltante se informan', () => {
    const s = ESQUEMAS_IMPORT.licencias;
    expect(s.safeParse({ usuario_codigo: 'PSI-001', licencia_codigo: 'LPSi-001', fecha_asignacion: '99/99/2026' }).success).toBe(false);
    expect(s.safeParse({ usuario_codigo: '', licencia_codigo: 'LPSi-001' }).success).toBe(false);
    expect(s.safeParse({ usuario_codigo: 'PSI-001', licencia_codigo: 'LPSi-001', fecha_asignacion: '01/10/2026' }).success).toBe(true);
  });
  it('las columnas que el archivo no trae no se tocan', () => {
    const r = ESQUEMAS_IMPORT.equipos.parse({ serial: 'SN-9' }) as Record<string, unknown>;
    expect('tarifa_mensual' in r).toBe(false);
  });
});

describe('Definiciones', () => {
  it('hay 4 recursos con esquema', () => {
    expect(RECURSOS.map((r) => r.id).sort()).toEqual(['catalogo', 'equipos', 'licencias', 'usuarios']);
  });
});

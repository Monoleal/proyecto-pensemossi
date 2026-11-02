import ExcelJS from 'exceljs';
import { z } from 'zod';
import {
  COLUMNAS_PERSONAL,
  MAX_FILAS_PERSONAL,
  type ClavePersonal,
} from '../config/personal.js';
import type { ErrorFila, FilaPersonal, LecturaExcel } from '../types/personal.js';
import { AppError } from './errores.js';

// Un .xlsx es un archivo ZIP: empieza por "PK\x03\x04". Se comprueba el contenido real,
// no la extensión ni lo que declare el navegador (mismo criterio que con las imágenes).
export function esXlsx(b: Buffer): boolean {
  return b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
}

// Minúsculas, sin tildes ni signos: "Fecha_de Ingreso:" -> "fecha de ingreso"
const normalizar = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// Una celda puede traer texto, número, fecha, hipervínculo (típico en correos), texto con
// formato o resultado de una fórmula. Aquí se reduce todo a texto plano.
function textoDeCelda(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((p) => p.text).join('').trim();
    if ('text' in v) return textoDeCelda(v.text as ExcelJS.CellValue); // hipervínculo
    if ('result' in v) return textoDeCelda(v.result as ExcelJS.CellValue); // fórmula
    if ('error' in v) return '';
  }
  return '';
}

function fechaValida(a: number, m: number, d: number): string | null {
  const f = new Date(Date.UTC(a, m - 1, d));
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return null;
  return f.toISOString().slice(0, 10);
}

// Acepta fecha real de Excel, número de serie, AAAA-MM-DD y DD/MM/AAAA (día primero, como en Colombia)
function leerFecha(v: ExcelJS.CellValue): string | null | 'invalida' {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') {
    // Número de serie de Excel (días desde 1899-12-30)
    const f = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86_400_000);
    return v > 0 && v < 80_000 ? f.toISOString().slice(0, 10) : 'invalida';
  }
  const t = textoDeCelda(v);
  if (!t) return null;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (m) return fechaValida(+m[1]!, +m[2]!, +m[3]!) ?? 'invalida';
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (m) return fechaValida(+m[3]!, +m[2]!, +m[1]!) ?? 'invalida';
  return 'invalida';
}

const vacioANull = (s: string) => (s.trim() === '' ? null : s.trim());

const filaSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre es obligatorio').max(200, 'Nombre demasiado largo'),
  ods: z.string().max(60, 'ODS demasiado largo').nullable(),
  contrato: z.string().max(100, 'Contrato demasiado largo').nullable(),
  correo: z.string().trim().toLowerCase().max(200).email('El correo no es válido'),
});

// Lee el Excel y devuelve las filas limpias, los errores por fila y cómo se interpretaron las columnas.
export async function leerExcelPersonal(archivo: Buffer): Promise<LecturaExcel> {
  const libro = new ExcelJS.Workbook();
  try {
    await libro.xlsx.load(archivo as unknown as ExcelJS.Buffer);
  } catch {
    throw new AppError(422, 'No se pudo leer el archivo. ¿Es un Excel (.xlsx) válido y sin contraseña?');
  }
  const hoja = libro.worksheets[0];
  if (!hoja) throw new AppError(422, 'El archivo no tiene hojas');

  // 1) Buscar la fila de encabezados (dentro de las primeras 10) que traiga las columnas obligatorias
  let filaEncabezado = 0;
  let columnas = new Map<ClavePersonal, number>(); // clave -> número de columna
  const encabezados = new Map<number, string>(); // número de columna -> texto original
  for (let r = 1; r <= Math.min(10, hoja.rowCount) && filaEncabezado === 0; r++) {
    const fila = hoja.getRow(r);
    const encontradas = new Map<ClavePersonal, number>();
    const textos = new Map<number, string>();
    fila.eachCell({ includeEmpty: false }, (celda, nCol) => {
      const original = textoDeCelda(celda.value);
      if (!original) return;
      textos.set(nCol, original);
      const norm = normalizar(original);
      const def = COLUMNAS_PERSONAL.find((c) => c.alias.includes(norm));
      if (def && !encontradas.has(def.clave)) encontradas.set(def.clave, nCol);
    });
    if (COLUMNAS_PERSONAL.filter((c) => c.obligatoria).every((c) => encontradas.has(c.clave))) {
      filaEncabezado = r;
      columnas = encontradas;
      textos.forEach((t, n) => encabezados.set(n, t));
    }
  }
  if (filaEncabezado === 0) {
    const esperadas = COLUMNAS_PERSONAL.filter((c) => c.obligatoria).map((c) => c.etiqueta).join(' y ');
    throw new AppError(422, `No se encontraron los encabezados obligatorios (${esperadas}) en las primeras filas del Excel`);
  }

  const usadas = new Set(columnas.values());
  const ignoradas = [...encabezados.entries()].filter(([n]) => !usadas.has(n)).map(([, t]) => t);
  const columnasUsadas: LecturaExcel['columnas'] = {};
  columnas.forEach((n, clave) => (columnasUsadas[clave] = encabezados.get(n)));

  // 2) Leer y validar cada fila
  const filas: FilaPersonal[] = [];
  const errores: ErrorFila[] = [];
  const correoEnFila = new Map<string, number>();
  let leidas = 0;

  for (let r = filaEncabezado + 1; r <= hoja.rowCount; r++) {
    const fila = hoja.getRow(r);
    const valor = (clave: ClavePersonal) => {
      const n = columnas.get(clave);
      return n ? fila.getCell(n).value : null;
    };
    const textos = COLUMNAS_PERSONAL.map((c) => textoDeCelda(valor(c.clave)));
    if (textos.every((t) => t === '')) continue; // fila vacía

    leidas++;
    if (leidas > MAX_FILAS_PERSONAL) {
      throw new AppError(422, `El archivo supera el máximo de ${MAX_FILAS_PERSONAL} filas`);
    }

    const problemas: string[] = [];
    const parcial = filaSchema.safeParse({
      nombre: textoDeCelda(valor('nombre')),
      ods: vacioANull(textoDeCelda(valor('ods'))),
      contrato: vacioANull(textoDeCelda(valor('contrato'))),
      correo: textoDeCelda(valor('correo')),
    });
    if (!parcial.success) problemas.push(...parcial.error.issues.map((i) => i.message));

    const fecha = leerFecha(valor('fecha_ingreso'));
    if (fecha === 'invalida') problemas.push('La fecha de ingreso no es válida (usa DD/MM/AAAA)');

    if (parcial.success) {
      const previa = correoEnFila.get(parcial.data.correo);
      if (previa !== undefined) problemas.push(`El correo ya aparece en la fila ${previa}`);
      else correoEnFila.set(parcial.data.correo, r);
    }

    if (problemas.length > 0 || !parcial.success || fecha === 'invalida') {
      errores.push({ fila: r, mensaje: problemas.join('. ') });
    } else {
      filas.push({ ...parcial.data, fecha_ingreso: fecha });
    }
  }

  return { filas, errores, columnas: columnasUsadas, ignoradas };
}

// Mismo esquema, para volver a validar las filas que el navegador envía al confirmar la carga
// Fecha AAAA-MM-DD real (descarta 2026-02-30)
export const fechaIsoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida')
  .refine((s) => {
    const [a, m, d] = s.split('-').map(Number);
    return fechaValida(a!, m!, d!) !== null;
  }, 'Fecha inválida');

export const filaPersonalSchema = filaSchema.extend({ fecha_ingreso: fechaIsoSchema.nullable() });

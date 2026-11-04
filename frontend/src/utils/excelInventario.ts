import type { ColDef, FilaCarga, RecursoDef } from '../types/inventario';

// Lectura y escritura de Excel en el navegador. ExcelJS pesa bastante, por eso se carga
// solo cuando el administrador pulsa "Cargar Excel" o "Exportar" (import dinámico).
const cargarExcelJS = async () => (await import('exceljs')).default;

const norm = (t: unknown) => String(t ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const claveDe = (c: ColDef) => c.claveImport ?? c.clave;
const encabezadoDe = (c: ColDef) => c.etiquetaImport ?? c.etiqueta;
const dos = (n: number) => String(n).padStart(2, '0');

// Devuelve el valor "plano" de una celda: texto, número, fecha ISO o null
function valorCelda(v: unknown): unknown {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return `${v.getUTCFullYear()}-${dos(v.getUTCMonth() + 1)}-${dos(v.getUTCDate())}`;
  if (typeof v === 'object') {
    const o = v as { result?: unknown; richText?: { text: string }[]; text?: unknown; hyperlink?: string };
    if (o.richText) return valorCelda(o.richText.map((r) => r.text).join(''));
    if ('result' in o) return valorCelda(o.result); // celda con fórmula: se toma el resultado
    if ('text' in o) return valorCelda(o.text); // hipervínculo
    return null;
  }
  if (typeof v === 'string') return v.trim() === '' ? null : v.trim();
  return v;
}

export interface LecturaExcel {
  filas: FilaCarga[];
  columnasReconocidas: string[];
  columnasIgnoradas: string[];
}

export async function leerExcel(archivo: File, recurso: RecursoDef): Promise<LecturaExcel> {
  const ExcelJS = await cargarExcelJS();
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(await archivo.arrayBuffer());
  const hoja = libro.getWorksheet(recurso.hoja) ?? libro.worksheets[0];
  if (!hoja) throw new Error('El archivo no tiene hojas');

  // Encabezados conocidos: por etiqueta o por el nombre usado en la carga (sin importar mayúsculas)
  const conocidos = new Map<string, ColDef>();
  for (const c of recurso.columnas) {
    conocidos.set(norm(encabezadoDe(c)), c);
    conocidos.set(norm(c.etiqueta), c);
  }
  // La fila de encabezados es la de las primeras 15 que reconoce más columnas
  let filaEnc = 0;
  let mejor = 0;
  for (let r = 1; r <= Math.min(15, hoja.rowCount); r++) {
    let n = 0;
    hoja.getRow(r).eachCell((cel) => {
      if (conocidos.has(norm(valorCelda(cel.value)))) n++;
    });
    if (n > mejor) {
      mejor = n;
      filaEnc = r;
    }
  }
  if (!filaEnc) throw new Error(`No encontré los encabezados esperados en la hoja "${hoja.name}"`);

  const columnas = new Map<number, ColDef>();
  const ignoradas: string[] = [];
  hoja.getRow(filaEnc).eachCell((cel, n) => {
    const texto = String(valorCelda(cel.value) ?? '');
    const def = conocidos.get(norm(texto));
    if (def && ![...columnas.values()].includes(def)) columnas.set(n, def);
    else if (texto) ignoradas.push(texto);
  });

  const filas: FilaCarga[] = [];
  for (let r = filaEnc + 1; r <= hoja.rowCount; r++) {
    const row = hoja.getRow(r);
    const valores: Record<string, unknown> = {};
    let hayDato = false;
    for (const [n, def] of columnas) {
      const v = valorCelda(row.getCell(n).value);
      valores[claveDe(def)] = v; // las columnas presentes pero vacías cuentan como "vaciar el dato"
      if (v !== null) hayDato = true;
    }
    if (hayDato) filas.push({ fila: r, valores });
  }
  return {
    filas,
    columnasReconocidas: [...columnas.values()].map(encabezadoDe),
    columnasIgnoradas: ignoradas,
  };
}

export interface ColumnaExtra {
  titulo: string;
  valor: (fila: Record<string, unknown>) => string | number | null;
}

// Exporta con los mismos encabezados que se usan para cargar (así lo exportado se puede volver a cargar)
export async function exportarExcel(recurso: RecursoDef, filas: Record<string, unknown>[], extras: ColumnaExtra[] = []) {
  const ExcelJS = await cargarExcelJS();
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet(recurso.hoja);
  const cols = recurso.columnas.filter((c) => c.clave !== 'activo');
  hoja.columns = [
    ...cols.map((c) => ({ header: encabezadoDe(c), key: c.clave, width: Math.max(14, encabezadoDe(c).length + 4) })),
    ...extras.map((x, i) => ({ header: x.titulo, key: `extra${i}`, width: Math.max(14, x.titulo.length + 4) })),
  ];
  hoja.getRow(1).font = { bold: true };
  hoja.views = [{ state: 'frozen', ySplit: 1 }];

  for (const f of filas) {
    const fila: Record<string, unknown> = {};
    for (const c of cols) {
      let v = f[c.clave] ?? null;
      if (c.tipo === 'relacion') {
        const rel = (c.relacion === 'usuario' ? f.usuario : f.licencia) as { codigo?: string } | null | undefined;
        v = rel?.codigo ?? null;
      } else if (c.tipo === 'seleccion') v = c.opciones?.find((o) => o.valor === v)?.etiqueta ?? v;
      else if (c.tipo === 'fecha' && typeof v === 'string') {
        const [y, m, d] = v.slice(0, 10).split('-').map(Number);
        v = new Date(Date.UTC(y, m - 1, d)); // se escribe como fecha real de Excel
      }
      fila[c.clave] = v;
    }
    extras.forEach((x, i) => (fila[`extra${i}`] = x.valor(f)));
    hoja.addRow(fila);
  }
  for (const c of cols) if (c.tipo === 'fecha') hoja.getColumn(c.clave).numFmt = 'dd/mm/yyyy';

  const datos = await libro.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([datos], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `Inventario_${recurso.nombre}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

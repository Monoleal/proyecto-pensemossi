import ExcelJS from 'exceljs';
import type { Empleado } from '../types/personal.js';

// Un texto que empieza por = + - @ podría interpretarse como fórmula si el archivo se
// convierte a CSV o se pega en otra herramienta. Se antepone un apóstrofo para que sea texto.
const neutralizar = (s: string | null): string | null =>
  s !== null && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;

function fechaDeIso(iso: string | null): Date | null {
  if (!iso) return null;
  const [a, m, d] = iso.split('-').map(Number);
  return a && m && d ? new Date(Date.UTC(a, m - 1, d)) : null;
}

// Genera el .xlsx del personal con el mismo orden de columnas que el de carga
// (Nombre, ODS, Contrato, Fecha de ingreso, Correo) más el Estado.
export async function construirExcelPersonal(empleados: Empleado[]): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  libro.creator = 'Plataforma PSI';
  libro.created = new Date();
  const hoja = libro.addWorksheet('Personal', { views: [{ state: 'frozen', ySplit: 1 }] });

  hoja.columns = [
    { header: 'Nombre', key: 'nombre', width: 32 },
    { header: 'ODS', key: 'ods', width: 14 },
    { header: 'Contrato', key: 'contrato', width: 26 },
    { header: 'Fecha de ingreso', key: 'fecha', width: 18, style: { numFmt: 'dd/mm/yyyy' } },
    { header: 'Correo', key: 'correo', width: 36 },
    { header: 'Estado', key: 'estado', width: 12 },
  ];
  hoja.getRow(1).font = { bold: true };
  hoja.autoFilter = { from: 'A1', to: 'F1' };

  for (const e of empleados) {
    hoja.addRow({
      nombre: neutralizar(e.nombre),
      ods: neutralizar(e.ods),
      contrato: neutralizar(e.contrato),
      fecha: fechaDeIso(e.fecha_ingreso),
      correo: neutralizar(e.correo),
      estado: e.activo ? 'Activo' : 'Retirado',
    });
  }

  return Buffer.from(await libro.xlsx.writeBuffer());
}

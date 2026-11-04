import { z } from 'zod';
import { RECURSOS, type ColDef, type RecursoDef, type RecursoId } from '../config/inventario.js';

// Los esquemas se arman a partir de config/inventario.ts: si se agrega o cambia una
// columna allí, la validación (API y carga de Excel) se actualiza sola.

const vacioANull = (v: unknown): unknown =>
  v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? null : v;

const fechaValida = (s: string): boolean => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

// Acepta "2026-10-15" y también "15/10/2026" (como se escribe en Colombia)
function aIsoFecha(v: unknown): unknown {
  const x = vacioANull(v);
  if (typeof x !== 'string') return x;
  const t = x.trim();
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : t;
}

function aNumero(v: unknown): unknown {
  const x = vacioANull(v);
  if (x === null || typeof x === 'number') return x;
  let t = String(x).trim().replace(/\s/g, '');
  if (!t.includes('.')) t = t.replace(',', '.'); // "12,5" → 12.5
  return t === '' ? null : Number(t);
}

const sinTildes = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

// Para campos de lista acepta el valor interno ("pago") o lo que se lee en pantalla ("De pago")
function aOpcion(c: ColDef, v: unknown): unknown {
  const x = vacioANull(v) ?? c.porDefecto ?? null;
  if (x === null) return null;
  const t = sinTildes(String(x));
  const op = c.opciones?.find((o) => sinTildes(o.valor) === t || sinTildes(o.etiqueta) === t);
  return op ? op.valor : String(x);
}

function campo(c: ColDef, modo: 'api' | 'import'): z.ZodTypeAny {
  let base: z.ZodTypeAny;
  switch (c.tipo) {
    case 'texto':
    case 'textoLargo': {
      const max = c.maxLongitud ?? 200;
      base = z.preprocess(
        (v) => {
          const x = vacioANull(v);
          return x === null ? null : String(x).trim();
        },
        z.string().max(max, `Máximo ${max} caracteres`).nullable()
      );
      break;
    }
    case 'numero':
      base = z.preprocess(
        (v) => aNumero(v) ?? (c.porDefecto !== undefined ? Number(c.porDefecto) : null),
        z.number({ invalid_type_error: 'Debe ser un número' }).min(0, 'No puede ser negativo').nullable()
      );
      break;
    case 'fecha':
      base = z.preprocess(aIsoFecha, z.string().refine(fechaValida, 'Fecha inválida').nullable());
      break;
    case 'seleccion': {
      const valores = (c.opciones ?? []).map((o) => o.valor) as [string, ...string[]];
      base = z.preprocess((v) => aOpcion(c, v), z.enum(valores, { errorMap: () => ({ message: 'Opción no válida' }) }).nullable());
      break;
    }
    case 'relacion':
      base =
        modo === 'api'
          ? z.preprocess(
              (v) => {
                const x = vacioANull(v);
                return x === null ? null : Number(x);
              },
              z.number({ invalid_type_error: 'Selección no válida' }).int().positive().nullable()
            )
          : z.preprocess(
              (v) => {
                const x = vacioANull(v);
                return x === null ? null : String(x).trim();
              },
              z.string().max(30).nullable()
            );
      break;
  }
  return c.obligatorio ? base.refine((v) => v !== null, 'Es obligatorio') : base;
}

const claveDe = (c: ColDef, modo: 'api' | 'import') => (modo === 'import' ? (c.claveImport ?? c.clave) : c.clave);

function forma(r: RecursoDef, modo: 'api' | 'import', soloEditables = false) {
  const cols = r.columnas.filter((c) => !(soloEditables && c.soloCreacion));
  return Object.fromEntries(cols.map((c) => [claveDe(c, modo), campo(c, modo)]));
}

// Crear: "codigo" es opcional (la base de datos lo genera) aunque no sea obligatorio de por sí
export const esquemaCrear = (r: RecursoDef) => z.object(forma(r, 'api'));
// Editar: solo viaja lo que cambió. "activo" sirve para retirar o reactivar.
export const esquemaEditar = (r: RecursoDef) =>
  z.object(forma(r, 'api', true)).partial().extend({ activo: z.boolean().optional() });
// Una fila de un Excel: las columnas que el archivo no trae simplemente no están (no se borran datos)
export const esquemaFilaImport = (r: RecursoDef) => z.object(forma(r, 'import')).partial();

export const ESQUEMAS_CREAR = Object.fromEntries(RECURSOS.map((r) => [r.id, esquemaCrear(r)])) as Record<RecursoId, ReturnType<typeof esquemaCrear>>;
export const ESQUEMAS_EDITAR = Object.fromEntries(RECURSOS.map((r) => [r.id, esquemaEditar(r)])) as Record<RecursoId, ReturnType<typeof esquemaEditar>>;
export const ESQUEMAS_IMPORT = Object.fromEntries(RECURSOS.map((r) => [r.id, esquemaFilaImport(r)])) as Record<RecursoId, ReturnType<typeof esquemaFilaImport>>;

// ---- Parámetros de las rutas ----
const recursoEnum = z.enum(['equipos', 'licencias', 'usuarios', 'catalogo']);
export const recursoParamSchema = z.object({ recurso: recursoEnum });
export const recursoIdParamSchema = z.object({
  recurso: recursoEnum,
  id: z.coerce.number().int().positive(),
});
export const eventosQuerySchema = z.object({
  ambito: z.enum(['hardware', 'software', 'usuarios']).optional(),
  limite: z.coerce.number().int().min(1).max(200).default(40),
});
export const importarSchema = z.object({
  archivo: z.string().max(200).optional(),
  aplicar: z.boolean().default(false),
  filas: z
    .array(z.object({ fila: z.number().int().positive(), valores: z.record(z.string(), z.unknown()) }))
    .min(1, 'El archivo no tiene filas para cargar')
    .max(2000, 'Máximo 2000 filas por carga'),
});

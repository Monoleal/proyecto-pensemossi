import { z } from 'zod';
import { MAX_FILAS_PERSONAL } from '../config/personal.js';
import { fechaIsoSchema, filaPersonalSchema } from '../utils/excelPersonal.js';

// ?retirar=1 en la vista previa (por defecto sí se marcan como retirados los que no aparecen)
export const previaQuerySchema = z.object({
  retirar: z.enum(['1', '0']).default('1'),
});

// Lo que el navegador envía al confirmar: se vuelve a validar todo (nunca se confía en el cliente)
export const aplicarCargaSchema = z.object({
  archivo: z.string().trim().min(1).max(200).default('carga.xlsx'),
  retirar: z.boolean(),
  filas: z.array(filaPersonalSchema).min(1, 'No hay filas para cargar').max(MAX_FILAS_PERSONAL),
});

// ---------- Edición desde la plataforma ----------

export const idEmpleadoSchema = z.object({ id: z.coerce.number().int().positive() });

// Campo de texto opcional: vacío o solo espacios se guarda como "sin valor"
const textoOpcional = (max: number, mensaje: string) =>
  z
    .string()
    .trim()
    .max(max, mensaje)
    .nullable()
    .transform((v) => (v ? v : null));

// "version" es la fecha de última modificación que vio quien edita (control de edición simultánea)
const versionSchema = z.string().datetime({ offset: true, message: 'Versión inválida' });

const camposEditables = {
  nombre: z.string().trim().min(2, 'El nombre es obligatorio').max(200, 'Nombre demasiado largo'),
  ods: textoOpcional(60, 'ODS demasiado largo'),
  contrato: textoOpcional(100, 'Contrato demasiado largo'),
  fecha_ingreso: fechaIsoSchema.nullable(),
};

// El correo NO se puede editar: identifica a la persona (por eso no está aquí)
export const editarEmpleadoSchema = z.object({ version: versionSchema, ...camposEditables });

export const agregarEmpleadoSchema = z.object({
  ...camposEditables,
  correo: z.string().trim().toLowerCase().max(200).email('El correo no es válido'),
});

export const estadoEmpleadoSchema = z.object({ version: versionSchema });

export const exportarQuerySchema = z.object({
  estado: z.enum(['activos', 'retirados', 'todos']).default('activos'),
  q: z.string().trim().max(200).default(''),
});

export type DatosEmpleado = z.infer<typeof editarEmpleadoSchema>;
export type DatosNuevoEmpleado = z.infer<typeof agregarEmpleadoSchema>;

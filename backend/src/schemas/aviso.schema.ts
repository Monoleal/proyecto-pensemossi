import { z } from 'zod';

export const SEVERIDADES_AVISO = ['info', 'advertencia', 'falla'] as const;
export type SeveridadAviso = (typeof SEVERIDADES_AVISO)[number];

export const idAvisoSchema = z.object({ id: z.coerce.number().int().positive() });

// El aviso se ve ANTES de iniciar sesión: solo texto plano y con límites claros.
const titulo = z.string().trim().min(3, 'El título necesita al menos 3 caracteres').max(120, 'Máximo 120 caracteres');
const mensaje = z.string().trim().min(3, 'El mensaje necesita al menos 3 caracteres').max(1000, 'Máximo 1000 caracteres');
const servicio = z
  .string()
  .trim()
  .max(60, 'Máximo 60 caracteres')
  .nullish()
  .transform((v) => (v ? v : null)); // texto vacío = sin servicio
const venceEn = z
  .string()
  .datetime({ offset: true, message: 'La fecha de retiro no es válida' })
  .nullish()
  .refine((v) => !v || new Date(v).getTime() > Date.now(), 'La fecha de retiro debe ser futura');

export const crearAvisoSchema = z.object({
  titulo,
  mensaje,
  severidad: z.enum(SEVERIDADES_AVISO).default('info'),
  servicio,
  vence_en: venceEn.transform((v) => v ?? null),
});

// Editar: cualquier subconjunto de campos, pero al menos uno. "vence_en: null" quita el retiro automático.
export const editarAvisoSchema = z
  .object({
    titulo: titulo.optional(),
    mensaje: mensaje.optional(),
    severidad: z.enum(SEVERIDADES_AVISO).optional(),
    servicio: z.string().trim().max(60, 'Máximo 60 caracteres').nullable().optional().transform((v) => (v === undefined ? undefined : v || null)),
    vence_en: venceEn,
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), 'No hay cambios que guardar');

import { z } from 'zod';
import { TIPOS_TICKET } from '../types/ticket.js';

// El detalle de cada formulario (campos, obligatorios...) está en
// config/formularios.ts y se valida en schemas/formulario.schema.ts
export const crearTicketSchema = z.object({
  tipo: z.enum(TIPOS_TICKET),
  valores: z.record(z.unknown()),
});

export const idTicketSchema = z.object({ id: z.coerce.number().int().positive() });

export const filtroListaSchema = z.object({
  estado: z.enum(['creado', 'asignado', 'en_proceso', 'finalizado']).optional(),
});

// Paso final: cómo se resolvió el ticket. Para finalizar debe existir al menos un paso registrado
// desde que se empezó a trabajar; si no lo hay, se envía aquí y se registra junto con el cierre.
const pasoFinalSchema = z.string().trim().min(2, 'Describe el paso final').max(2000).optional();

export const cambiarEstadoSchema = z.object({
  estado: z.enum(['en_proceso', 'finalizado']),
  paso_final: pasoFinalSchema,
});

export const cambiarUrgenciaSchema = z.object({
  urgencia: z.enum(['baja', 'media', 'alta']),
});

export const nuevoPasoSchema = z.object({
  detalle: z.string().trim().min(2, 'Describe el paso').max(2000),
});

export const usuarioIdSchema = z.string().uuid('El id de usuario no es válido');

export const tipoTicketSchema = z.object({ tipo: z.enum(TIPOS_TICKET) });

export const nuevoComentarioSchema = z.object({
  texto: z.string().trim().min(1, 'Escribe un comentario').max(2000, 'Máximo 2000 caracteres'),
});

// ---- Banco de conocimiento ----
// Misma regla que la función SQL banco_normalizar_etiqueta: minúscula, sin tildes ni espacios.
// "#Fallas VPN" → "fallas-vpn"
export function normalizarEtiqueta(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quita tildes (ñ → n, ü → u)
    .replace(/^#+/, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const etiquetasSchema = z
  .array(z.string())
  .transform((lista) => [...new Set(lista.map(normalizarEtiqueta).filter(Boolean))])
  .pipe(
    z
      .array(z.string().regex(/^[a-z0-9][a-z0-9_-]{1,29}$/, 'Cada etiqueta debe tener entre 2 y 30 caracteres'))
      .min(1, 'Agrega al menos una etiqueta')
      .max(5, 'Máximo 5 etiquetas')
  );

const resumenSchema = z
  .string()
  .trim()
  .min(10, 'Cuenta brevemente cómo se resolvió (mínimo 10 caracteres)')
  .max(4000, 'Máximo 4000 caracteres');

export const guardarBancoSchema = z.object({
  resumen: resumenSchema,
  etiquetas: etiquetasSchema,
  finalizar: z.boolean().default(false), // true: finaliza el ticket y lo guarda en una sola operación
  paso_final: pasoFinalSchema, // ver cambiarEstadoSchema
});

export const editarBancoSchema = z
  .object({
    resumen: resumenSchema.optional(),
    etiquetas: etiquetasSchema.optional(),
    activo: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'No hay nada que cambiar');

export const consultaBancoSchema = z.object({
  q: z.string().trim().max(100).optional(),
  etiqueta: z.string().trim().max(40).optional(),
});

export const idEntradaSchema = z.object({ id: z.coerce.number().int().positive() });

// ---- Novedades ----
// "hasta" (opcional): fecha del último evento que la persona alcanzó a ver
export const marcarVistoSchema = z.object({
  hasta: z.string().datetime({ offset: true }).optional(),
});

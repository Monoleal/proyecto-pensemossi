import { z } from 'zod';

// El detalle de cada formulario (campos, obligatorios...) está en
// config/formularios.ts y se valida en schemas/formulario.schema.ts
export const crearTicketSchema = z.object({
  tipo: z.enum(['administrativo', 'tecnico']),
  valores: z.record(z.unknown()),
});

export const idTicketSchema = z.object({ id: z.coerce.number().int().positive() });

export const filtroListaSchema = z.object({
  estado: z.enum(['creado', 'asignado', 'en_proceso', 'finalizado']).optional(),
});

export const cambiarEstadoSchema = z.object({
  estado: z.enum(['en_proceso', 'finalizado']),
});

export const cambiarUrgenciaSchema = z.object({
  urgencia: z.enum(['baja', 'media', 'alta']),
});

export const nuevoPasoSchema = z.object({
  detalle: z.string().trim().min(2, 'Describe el paso').max(2000),
});

export const usuarioIdSchema = z.string().uuid('El id de usuario no es válido');

export const tipoTicketSchema = z.object({ tipo: z.enum(['administrativo', 'tecnico']) });

export const nuevoComentarioSchema = z.object({
  texto: z.string().trim().min(1, 'Escribe un comentario').max(2000, 'Máximo 2000 caracteres'),
});

import { z } from 'zod';

const titulo = z.string().trim().min(3, 'Mínimo 3 caracteres').max(150);
const descripcion = z.string().trim().min(5, 'Mínimo 5 caracteres').max(5000);

// NOTA: los campos de "datos" de cada formulario son un primer borrador.
// Los iremos refinando; .passthrough() deja pasar campos extra mientras tanto.
const administrativo = z.object({
  tipo: z.literal('administrativo'),
  titulo,
  descripcion,
  datos: z
    .object({
      categoria: z.enum(['creacion_usuario', 'actualizacion_usuario', 'ods', 'contrato', 'otro']),
    })
    .passthrough(),
});

const tecnico = z.object({
  tipo: z.literal('tecnico'),
  titulo,
  descripcion,
  urgencia: z.enum(['baja', 'media', 'alta']),
  datos: z
    .object({
      tipo_solicitud: z.string().trim().min(1, 'Indica el tipo de solicitud'),
    })
    .passthrough(),
});

// Según el valor de "tipo", se aplica uno u otro formulario
export const crearTicketSchema = z.discriminatedUnion('tipo', [administrativo, tecnico]);
export type CrearTicketInput = z.infer<typeof crearTicketSchema>;

export const idTicketSchema = z.object({ id: z.coerce.number().int().positive() });

export const filtroListaSchema = z.object({
  estado: z.enum(['creado', 'asignado', 'en_proceso', 'finalizado']).optional(),
});

export const cambiarEstadoSchema = z.object({
  estado: z.enum(['en_proceso', 'finalizado']),
});

export const nuevoPasoSchema = z.object({
  detalle: z.string().trim().min(2, 'Describe el paso').max(2000),
});

export const usuarioIdSchema = z.string().uuid('El id de usuario no es válido');

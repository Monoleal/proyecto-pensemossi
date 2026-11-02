import { z } from 'zod';
import { MAX_FILAS_PERSONAL } from '../config/personal.js';
import { filaPersonalSchema } from '../utils/excelPersonal.js';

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

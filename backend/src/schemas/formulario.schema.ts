import { z } from 'zod';
import { FORMULARIOS, type CampoDef } from '../config/formularios.js';
import type { TipoTicket, Urgencia } from '../types/ticket.js';
import { AppError } from '../utils/errores.js';

// Convierte la definición de UN campo en una regla de validación de zod
function esquemaCampo(c: CampoDef): z.ZodTypeAny {
  const requerido = c.obligatorio !== false;

  if (c.tipo === 'seleccion') {
    const valores = (c.opciones ?? []).map((o) => o.valor);
    if (valores.length === 0) throw new Error(`El campo "${c.clave}" no tiene opciones`);
    const opcion = z.enum(valores as [string, ...string[]], {
      errorMap: () => ({ message: 'Elige una opción válida' }),
    });
    return requerido ? opcion : opcion.optional();
  }

  const texto = z
    .string({ required_error: 'Este campo es obligatorio', invalid_type_error: 'Texto no válido' })
    .trim()
    .max(c.maxLongitud ?? (c.tipo === 'textoLargo' ? 5000 : 200), 'Es demasiado largo');
  return requerido ? texto.min(1, 'Este campo es obligatorio') : texto.optional();
}

export interface TicketProcesado {
  titulo: string;
  descripcion: string;
  urgencia: Urgencia | null;
  datos: Record<string, string>;
}

// Valida los valores del formulario según su definición y los reparte
// entre las columnas del ticket (descripción, urgencia) y el JSON "datos".
// Si algo es inválido lanza un ZodError (el manejador central responde 400).
export function procesarFormulario(
  tipo: TipoTicket,
  valores: Record<string, unknown>
): TicketProcesado {
  const def = FORMULARIOS.find((f) => f.tipo === tipo);
  if (!def) throw new AppError(400, `Tipo de ticket desconocido: ${tipo}`);

  const esquema = z.object(Object.fromEntries(def.campos.map((c) => [c.clave, esquemaCampo(c)])));
  const v = esquema.parse(valores) as Record<string, string | undefined>;

  let descripcion = '';
  let urgencia: Urgencia | null = null;
  const datos: Record<string, string> = {};
  const todos: Record<string, string> = {};

  for (const c of def.campos) {
    const valor = v[c.clave] ?? '';
    todos[c.clave] = valor;
    if (c.destino === 'descripcion') descripcion = valor;
    else if (c.destino === 'urgencia') urgencia = (valor as Urgencia) || null;
    else if (valor !== '') datos[c.clave] = valor;
  }

  return { titulo: def.titulo(todos).trim().slice(0, 150), descripcion, urgencia, datos };
}

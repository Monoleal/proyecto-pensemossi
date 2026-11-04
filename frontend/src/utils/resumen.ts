import type { Ticket, TipoTicket, Urgencia } from '../types/ticket';
import { claveMes, diasDelMes, enMes, inicioMes, sumarMeses } from './fechas';
import { nombreDe } from './formato';

export interface ResumenMes {
  creados: number;
  finalizados: number;
  abiertosAlCierre: number; // tickets sin finalizar cuando terminó el mes (o ahora, si es el mes actual)
  tiempoPromedioMs: number | null; // creación -> finalización, de los finalizados en el mes
  porTipo: Record<TipoTicket, number>; // de los creados en el mes
  porUrgencia: Record<Urgencia, number>; // requerimientos e incidentes creados en el mes
  porAdministrador: { nombre: string; finalizados: number }[]; // finalizados en el mes
  porDia: { dia: number; creados: number; finalizados: number }[];
}

// ¿El ticket seguía sin finalizar cuando terminó el mes? (si el mes es el actual, equivale a "abierto ahora")
// La usan el resumen (para contar) y el panel (para listar), así ambos coinciden siempre.
export function abiertoAlCierre(t: Ticket, mes: string): boolean {
  const finMes = inicioMes(sumarMeses(mes, 1)).getTime(); // primer instante del mes siguiente
  return (
    new Date(t.creado_en).getTime() < finMes &&
    (t.finalizado_en === null || new Date(t.finalizado_en).getTime() >= finMes)
  );
}

export function calcularResumen(tickets: Ticket[], mes: string): ResumenMes {
  const creadosMes = tickets.filter((t) => enMes(t.creado_en, mes));
  const finalizadosMes = tickets.filter((t) => enMes(t.finalizado_en, mes));

  const abiertosAlCierre = tickets.filter((t) => abiertoAlCierre(t, mes)).length;

  const tiempos = finalizadosMes.map(
    (t) => new Date(t.finalizado_en as string).getTime() - new Date(t.creado_en).getTime()
  );
  const tiempoPromedioMs = tiempos.length ? tiempos.reduce((a, b) => a + b, 0) / tiempos.length : null;

  const porUrgencia: Record<Urgencia, number> = { alta: 0, media: 0, baja: 0 };
  for (const t of creadosMes) if (t.urgencia) porUrgencia[t.urgencia] += 1;

  const porAdmin = new Map<string, number>();
  for (const t of finalizadosMes) {
    const nombre = t.asignado ? nombreDe(t.asignado) : 'Sin responsable';
    porAdmin.set(nombre, (porAdmin.get(nombre) ?? 0) + 1);
  }

  const porDia = Array.from({ length: diasDelMes(mes) }, (_, i) => ({
    dia: i + 1,
    creados: creadosMes.filter((t) => new Date(t.creado_en).getDate() === i + 1).length,
    finalizados: finalizadosMes.filter((t) => new Date(t.finalizado_en as string).getDate() === i + 1).length,
  }));

  return {
    creados: creadosMes.length,
    finalizados: finalizadosMes.length,
    abiertosAlCierre,
    tiempoPromedioMs,
    porTipo: {
      solicitud: creadosMes.filter((t) => t.tipo === 'solicitud').length,
      requerimiento: creadosMes.filter((t) => t.tipo === 'requerimiento').length,
      incidente: creadosMes.filter((t) => t.tipo === 'incidente').length,
    },
    porUrgencia,
    porAdministrador: [...porAdmin.entries()]
      .map(([nombre, finalizados]) => ({ nombre, finalizados }))
      .sort((a, b) => b.finalizados - a.finalizados),
    porDia,
  };
}

// Creados y finalizados de los últimos "cantidad" meses, hasta "hasta" incluido (el más antiguo primero)
export function tendencia(tickets: Ticket[], hasta: string, cantidad = 6) {
  return Array.from({ length: cantidad }, (_, i) => {
    const mes = sumarMeses(hasta, i - (cantidad - 1));
    return {
      mes,
      creados: tickets.filter((t) => enMes(t.creado_en, mes)).length,
      finalizados: tickets.filter((t) => enMes(t.finalizado_en, mes)).length,
    };
  });
}

export const mesActual = (): string => claveMes(new Date());

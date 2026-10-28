import type { Ticket } from '../types/ticket';
import { ETIQUETA_TIPO, nombreDe, numeroTicket } from './formato';

// Minúsculas y sin tildes: "Técnico" y "tecnico" deben encontrarse entre sí
export const normalizar = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Todo el texto de un ticket en el que tiene sentido buscar. Incluye los valores de
// los campos del formulario (ODS, CW, requerimiento...), así que un formulario nuevo
// o un campo añadido se vuelve buscable sin tocar nada aquí.
function textoBuscable(t: Ticket): string {
  const partes = [
    numeroTicket(t.id),
    t.titulo,
    t.descripcion,
    ETIQUETA_TIPO[t.tipo],
    nombreDe(t.solicitante),
    t.solicitante?.correo,
    nombreDe(t.asignado),
    ...Object.values(t.datos).map(String),
  ];
  return normalizar(partes.filter(Boolean).join(' | '));
}

// Todas las palabras escritas deben aparecer (en cualquier orden): "ods 2112" o "juan alta"
export function coincide(t: Ticket, consulta: string): boolean {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const texto = textoBuscable(t);
  return palabras.every((p) => texto.includes(p));
}

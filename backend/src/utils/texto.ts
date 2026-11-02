// Minúsculas y sin tildes: "Técnico" y "tecnico" deben encontrarse entre sí
export const sinTildes = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Todas las palabras de la consulta deben aparecer en el texto (en cualquier orden).
// Es la misma regla de búsqueda que usa la pantalla, para que lo exportado coincida con lo visible.
export function coincideTexto(texto: string, consulta: string): boolean {
  const palabras = sinTildes(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const t = sinTildes(texto);
  return palabras.every((p) => t.includes(p));
}

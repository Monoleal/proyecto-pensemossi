export const TIPOS_IMAGEN = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGENES = 5;

// Devuelve un mensaje si el archivo no sirve, o null si está bien
// (el backend vuelve a comprobarlo: esto solo ahorra una ida y vuelta).
export function validarImagen(f: File): string | null {
  if (!TIPOS_IMAGEN.includes(f.type)) return `"${f.name}": solo se permiten PNG, JPG, WEBP o GIF`;
  if (f.size > MAX_BYTES) return `"${f.name}": supera los 5 MB`;
  return null;
}

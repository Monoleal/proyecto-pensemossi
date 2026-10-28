export type TipoImagen = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';

export const EXTENSION: Record<TipoImagen, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

// Detecta el tipo REAL mirando los primeros bytes del archivo ("firma"), sin fiarse de
// la extensión ni de lo que declare el cliente. Así no se cuela un ejecutable renombrado.
// SVG queda fuera a propósito: puede contener scripts.
export function detectarImagen(b: Buffer): TipoImagen | null {
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 6) {
    const cab = b.subarray(0, 6).toString('ascii');
    if (cab === 'GIF87a' || cab === 'GIF89a') return 'image/gif';
  }
  if (b.length >= 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

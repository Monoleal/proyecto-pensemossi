// Igual que en el servidor: minúscula, sin tildes ni espacios. "#Fallas VPN" → "fallas-vpn"
export function normalizarEtiqueta(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/^#+/, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const MAX_ETIQUETAS = 5;

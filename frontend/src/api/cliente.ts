const CLAVE = 'psi_usuario_id';

// MODO PRUEBAS: guardamos el id del usuario elegido y lo enviamos en cada petición.
// Cuando llegue el login real, este es el único archivo que cambia (enviará el token).
export function obtenerUsuarioId(): string | null {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

export function guardarUsuarioId(id: string | null): void {
  try {
    if (id) localStorage.setItem(CLAVE, id);
    else localStorage.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento disponible: se ignora */
  }
}

export interface DetalleError {
  campo: string;
  mensaje: string;
}

// Error del backend; "detalles" trae los errores por campo cuando la validación falla
export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    public readonly detalles: DetalleError[] = []
  ) {
    super(mensaje);
  }
}

// Única función que habla con el backend. <T> es el tipo que esperamos recibir.
export async function peticion<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const headers = new Headers(opciones.headers);
  // Si el cuerpo es texto, es JSON. Si es un archivo, el llamador fija su Content-Type.
  if (typeof opciones.body === 'string') headers.set('Content-Type', 'application/json');
  const id = obtenerUsuarioId();
  if (id) headers.set('x-usuario-id', id);

  const r = await fetch(`/api${ruta}`, { ...opciones, headers });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    throw new ErrorApi(d.error || `Error ${r.status}`, d.detalles ?? []);
  }
  return (r.status === 204 ? null : await r.json()) as T;
}

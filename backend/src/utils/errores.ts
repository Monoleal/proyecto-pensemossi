// Error "esperado" con un código HTTP. El manejador central lo convierte en respuesta.
export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

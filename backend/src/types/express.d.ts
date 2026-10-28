import type { UsuarioActual } from './ticket.js';

// Le dice a TypeScript que req.usuario existe (lo agrega el middleware "autenticar")
declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioActual;
    }
  }
}

export {};

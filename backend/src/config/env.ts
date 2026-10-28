export const env = {
  port: Number(process.env.PORT) || 3001,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  authMode: process.env.AUTH_MODE ?? '',
  nodeEnv: process.env.NODE_ENV ?? 'development',
};

// Seguro por diseño: el modo de pruebas jamás puede activarse en producción
if (env.authMode === 'dev' && env.nodeEnv === 'production') {
  throw new Error('AUTH_MODE=dev no está permitido en producción');
}

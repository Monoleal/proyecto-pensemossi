import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { manejadorErrores, noEncontrado } from './middleware/errores.js';
import apiRouter from './routes/index.js';

export const app = express();

app.use(cors({ origin: env.frontendUrl }));
app.use(express.json({ limit: '1mb' }));

app.use('/api', apiRouter);

// Siempre al final: rutas inexistentes y manejo central de errores
app.use(noEncontrado);
app.use(manejadorErrores);

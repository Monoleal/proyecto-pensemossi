import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { manejadorErrores, noEncontrado } from './middleware/errores.js';
import apiRouter from './routes/index.js';

export const app = express();

app.use(cors({ origin: env.frontendUrl }));
// Las cargas de Excel llegan como JSON y pueden pesar más que el límite normal
app.use('/api/inventario', express.json({ limit: '2mb' }));
app.use(express.json());

app.use('/api', apiRouter);

// Siempre al final: rutas inexistentes y manejo central de errores
app.use(noEncontrado);
app.use(manejadorErrores);

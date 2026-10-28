import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.js';
import tareasRouter from './routes/tareas.js';

const app = express();
const port = Number(process.env.PORT) || 3001;

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/api/tareas', tareasRouter);

app.listen(port, () => console.log(`API lista en http://localhost:${port}`));

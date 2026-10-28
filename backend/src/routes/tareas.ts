import { Router } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '../config/supabase.js';
import { PRIORIDADES, type NuevaTarea, type Tarea } from '../types/tarea.js';

const router = Router();

// Devuelve el cliente de Supabase o lanza error si no está configurado.
// Así TypeScript sabe que, dentro de las rutas, el cliente nunca es null.
function db(): SupabaseClient {
  if (!supabase) throw new Error('Supabase no está configurado');
  return supabase;
}

// Si no hay llaves de Supabase, respondemos claro en vez de romper
router.use((_req, res, next) => {
  if (!supabase) return res.status(503).json({ error: 'Supabase no está configurado' });
  next();
});

// Listar
router.get('/', async (_req, res) => {
  const { data, error } = await db()
    .from('tareas')
    .select('*')
    .order('creada_en', { ascending: false })
    .returns<Tarea[]>();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Crear
router.post('/', async (req, res) => {
  const body = (req.body ?? {}) as NuevaTarea;
  const titulo = (body.titulo ?? '').trim();
  if (!titulo) return res.status(400).json({ error: 'El título es obligatorio' });

  const prioridad =
    body.prioridad && PRIORIDADES.includes(body.prioridad) ? body.prioridad : 'media';

  const { data, error } = await db()
    .from('tareas')
    .insert({ titulo, prioridad })
    .select()
    .single<Tarea>();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

// Actualizar (marcar completada)
router.patch('/:id', async (req, res) => {
  const { data, error } = await db()
    .from('tareas')
    .update({ completada: Boolean(req.body?.completada) })
    .eq('id', req.params.id)
    .select()
    .single<Tarea>();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Borrar
router.delete('/:id', async (req, res) => {
  const { error } = await db().from('tareas').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).end();
});

export default router;

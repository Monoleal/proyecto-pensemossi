import { Router } from 'express';
import { supabase } from '../config/supabase.js';

const router = Router();

// Si no hay llaves de Supabase, respondemos claro en vez de romper
router.use((_req, res, next) => {
  if (!supabase) return res.status(503).json({ error: 'Supabase no está configurado' });
  next();
});

// Listar
router.get('/', async (_req, res) => {
  const { data, error } = await supabase
    .from('tareas')
    .select('*')
    .order('creada_en', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Crear
router.post('/', async (req, res) => {
  const titulo = (req.body?.titulo || '').trim();
  if (!titulo) return res.status(400).json({ error: 'El título es obligatorio' });
  const prioridad = ['baja', 'media', 'alta'].includes(req.body?.prioridad)
    ? req.body.prioridad
    : 'media';
  const { data, error } = await supabase
    .from('tareas')
    .insert({ titulo, prioridad })
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

// Actualizar (marcar completada)
router.patch('/:id', async (req, res) => {
  const { data, error } = await supabase
    .from('tareas')
    .update({ completada: Boolean(req.body?.completada) })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Borrar
router.delete('/:id', async (req, res) => {
  const { error } = await supabase.from('tareas').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).end();
});

export default router;

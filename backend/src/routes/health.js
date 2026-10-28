import { Router } from 'express';
import { supabase } from '../config/supabase.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({ ok: true, supabaseConfigured: Boolean(supabase) });
});

export default router;

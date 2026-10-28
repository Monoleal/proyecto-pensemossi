-- Ejecutar en Supabase > SQL Editor
-- 1) Renombrar a minúscula (evita tener que usar comillas siempre)
alter table public.tareas rename column "Prioridad" to prioridad;

-- 2) Valor por defecto y filas existentes
update public.tareas set prioridad = 'media' where prioridad is null;
alter table public.tareas alter column prioridad set default 'media';
alter table public.tareas alter column prioridad set not null;

-- 3) Solo permitir estos valores
alter table public.tareas
  add constraint tareas_prioridad_check check (prioridad in ('baja', 'media', 'alta'));

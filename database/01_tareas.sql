-- Pega esto en Supabase > SQL Editor > New query > Run
create table if not exists public.tareas (
  id bigint generated always as identity primary key,
  titulo text not null,
  completada boolean not null default false,
  creada_en timestamptz not null default now()
);

-- Seguridad: el backend usa la service_role key, que ignora RLS.
-- Activarlo evita que alguien acceda a la tabla con la anon key.
alter table public.tareas enable row level security;

insert into public.tareas (titulo) values
  ('Mi primera tarea desde Supabase'),
  ('Conectar React con Node');

-- =====================================================================
--  07 · Permisos independientes del rol (panel "Personal")
--  Ejecutar UNA vez en Supabase → SQL Editor → New query → Run.
--
--  El rol (solicitante / administración) sigue igual: decide quién atiende
--  tickets. Los permisos son aparte y se pueden combinar libremente:
--    personal_ver       entrar al panel "Personal" como observador
--    personal_cargar    subir el Excel del personal
--    personal_editar    modificar registros desde la plataforma (etapa posterior)
--    personal_exportar  descargar el personal a Excel (etapa posterior)
--  Cualquier permiso personal_* incluye también personal_ver.
-- =====================================================================

create type public.permiso_app as enum (
  'personal_ver', 'personal_cargar', 'personal_editar', 'personal_exportar'
);

create table public.perfil_permisos (
  perfil_id    uuid not null references public.perfiles (id) on delete cascade,
  permiso      public.permiso_app not null,
  otorgado_en  timestamptz not null default now(),
  primary key (perfil_id, permiso)
);

-- ¿Quien hace la consulta tiene este permiso? (personal_ver lo da cualquier permiso personal_*)
create or replace function public.tiene_permiso(p public.permiso_app)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfil_permisos
    where perfil_id = (select auth.uid())
      and (permiso = p or p = 'personal_ver')
  );
$$;

alter table public.perfil_permisos enable row level security;

-- Cada quien ve los suyos; administración de tickets ve todos (para poder gestionarlos).
create policy "permisos: ver propios o admin" on public.perfil_permisos
  for select using (perfil_id = (select auth.uid()) or public.es_admin());

-- Solo se asignan desde el SQL Editor (o el backend con la llave de servicio).
-- No hay políticas de insert/update/delete: nadie puede darse permisos a sí mismo.

-- ---------------------------------------------------------------------
--  EJEMPLOS para asignar permisos (reemplaza los correos y ejecuta):
--
--  -- Observador: solo ve el panel
--  insert into public.perfil_permisos (perfil_id, permiso)
--  select id, 'personal_ver' from public.perfiles where correo = 'persona@empresa.com'
--  on conflict do nothing;
--
--  -- Responsable del Personal: ve y carga el Excel
--  insert into public.perfil_permisos (perfil_id, permiso)
--  select id, p from public.perfiles, unnest(array['personal_ver','personal_cargar']::public.permiso_app[]) as p
--  where correo = 'responsable@empresa.com'
--  on conflict do nothing;
--
--  -- Quitar un permiso
--  delete from public.perfil_permisos
--  where permiso = 'personal_cargar'
--    and perfil_id = (select id from public.perfiles where correo = 'persona@empresa.com');
-- ---------------------------------------------------------------------

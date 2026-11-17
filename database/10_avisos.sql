-- =====================================================================
--  10 · Avisos (comunicados de administración visibles para todos)
--  Ejecutar en Supabase → SQL Editor → New query → Run (una sola vez).
--
--  Qué crea:
--   · severidad_aviso   información / advertencia / falla
--   · avisos            un aviso por fila. Está "activo" mientras no tenga
--                       fecha de resolución y no haya pasado su vencimiento.
--
--  Quién lo lee: el backend publica los avisos ACTIVOS sin exigir sesión
--  (se ven en la pantalla de login). Quién lo escribe: solo administración,
--  a través del backend. Por eso la tabla no tiene políticas de lectura
--  pública: con la llave pública del navegador solo administración puede leerla.
--
--  Es seguro ejecutarlo de nuevo: usa "if not exists" / "or replace".
-- =====================================================================

do $$
begin
  if not exists (select 1 from pg_type where typname = 'severidad_aviso') then
    create type public.severidad_aviso as enum ('info', 'advertencia', 'falla');
  end if;
end $$;

create table if not exists public.avisos (
  id              bigint generated always as identity primary key,
  titulo          text not null,
  mensaje         text not null,
  severidad       public.severidad_aviso not null default 'info',
  servicio        text,                                   -- Outlook, Teams, VPN... (opcional)
  vence_en        timestamptz,                            -- retiro automático (opcional)
  creado_por      uuid not null references public.perfiles (id),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  resuelto_por    uuid references public.perfiles (id),
  resuelto_en     timestamptz,                            -- null = sigue activo
  constraint titulo_con_contenido  check (char_length(btrim(titulo))  between 3 and 120),
  constraint mensaje_con_contenido check (char_length(btrim(mensaje)) between 3 and 1000),
  constraint servicio_con_contenido check (servicio is null or char_length(btrim(servicio)) between 1 and 60),
  constraint resuelto_coherente check ((resuelto_en is null) = (resuelto_por is null))
);

create index if not exists avisos_activos_idx on public.avisos (creado_en desc) where resuelto_en is null;

-- Reutiliza la función de los tickets que mantiene "actualizado_en" al día
drop trigger if exists avisos_actualizado_en on public.avisos;
create trigger avisos_actualizado_en
  before update on public.avisos
  for each row execute function public.tocar_actualizado_en();

alter table public.avisos enable row level security;

drop policy if exists "avisos: admin ve" on public.avisos;
create policy "avisos: admin ve" on public.avisos
  for select using (public.es_admin());

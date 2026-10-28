-- =====================================================================
-- Modelo de datos: plataforma de tickets
-- Ejecutar UNA vez en Supabase > SQL Editor > New query > Run
-- (No toca la tabla de práctica "tareas"; la eliminaremos más adelante.)
-- =====================================================================

-- ---------- 1. Tipos enumerados (listas cerradas de valores) ----------
create type public.rol_usuario     as enum ('solicitante', 'administracion');
create type public.tipo_ticket     as enum ('administrativo', 'tecnico');
create type public.estado_ticket   as enum ('creado', 'asignado', 'en_proceso', 'finalizado');
create type public.urgencia_ticket as enum ('baja', 'media', 'alta');
create type public.tipo_evento     as enum ('creacion', 'cambio_estado', 'asignacion', 'paso', 'comentario');

-- ---------- 2. Perfiles (uno por persona que entra con Microsoft) ----------
-- "id" es el mismo id del usuario en el sistema de autenticación de Supabase.
create table public.perfiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  correo     text not null,
  nombre     text,
  rol        public.rol_usuario not null default 'solicitante',
  creado_en  timestamptz not null default now()
);

-- Crea el perfil automáticamente la primera vez que alguien inicia sesión.
create or replace function public.crear_perfil_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, correo, nombre)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  );
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_nuevo_usuario();

-- ---------- 3. Tickets ----------
-- Campos comunes en columnas; campos propios de cada formulario en "datos" (JSON).
-- El número visible (TCK-0001) se calcula en la aplicación a partir del id.
create table public.tickets (
  id              bigint generated always as identity primary key,
  tipo            public.tipo_ticket   not null,
  estado          public.estado_ticket not null default 'creado',
  titulo          text not null,
  descripcion     text not null,
  urgencia        public.urgencia_ticket,            -- solo aplica a tickets técnicos
  datos           jsonb not null default '{}'::jsonb, -- campos específicos del formulario
  solicitante_id  uuid not null references public.perfiles (id),
  asignado_a      uuid references public.perfiles (id),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  finalizado_en   timestamptz,

  -- Los técnicos exigen urgencia; los administrativos no la tienen.
  constraint urgencia_segun_tipo check (
    (tipo = 'tecnico' and urgencia is not null) or
    (tipo = 'administrativo' and urgencia is null)
  ),
  -- Un ticket "creado" no tiene responsable; en cualquier otro estado, sí.
  constraint responsable_segun_estado check (
    estado = 'creado' or asignado_a is not null
  )
);

create index tickets_solicitante_idx on public.tickets (solicitante_id);
create index tickets_asignado_idx    on public.tickets (asignado_a);
create index tickets_estado_idx      on public.tickets (estado);

-- Mantiene "actualizado_en" al día en cada modificación.
create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

create trigger tickets_actualizado_en
  before update on public.tickets
  for each row execute function public.tocar_actualizado_en();

-- ---------- 4. Historial de eventos (quién hizo qué y cuándo) ----------
create table public.ticket_eventos (
  id         bigint generated always as identity primary key,
  ticket_id  bigint not null references public.tickets (id) on delete cascade,
  autor_id   uuid   not null references public.perfiles (id),
  tipo       public.tipo_evento not null,
  detalle    text,
  creado_en  timestamptz not null default now()
);

create index ticket_eventos_ticket_idx on public.ticket_eventos (ticket_id);

-- ---------- 5. Adjuntos (el archivo vive en Supabase Storage) ----------
create table public.ticket_adjuntos (
  id               bigint generated always as identity primary key,
  ticket_id        bigint not null references public.tickets (id) on delete cascade,
  subido_por       uuid   not null references public.perfiles (id),
  ruta             text   not null,  -- ruta del archivo dentro del bucket de Storage
  nombre_original  text   not null,
  tipo_mime        text,
  tamano_bytes     bigint,
  creado_en        timestamptz not null default now()
);

create index ticket_adjuntos_ticket_idx on public.ticket_adjuntos (ticket_id);

-- ---------- 6. Seguridad (RLS) ----------
-- Función auxiliar: ¿quien hace la consulta es de administración?
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol = 'administracion'
  );
$$;

alter table public.perfiles        enable row level security;
alter table public.tickets         enable row level security;
alter table public.ticket_eventos  enable row level security;
alter table public.ticket_adjuntos enable row level security;

-- Perfiles: cada quien ve el suyo; administración ve todos.
create policy "perfiles: ver propio o admin" on public.perfiles
  for select using (id = (select auth.uid()) or public.es_admin());

-- Tickets: el solicitante ve y crea los suyos; administración ve y modifica todos.
create policy "tickets: ver propios o admin" on public.tickets
  for select using (solicitante_id = (select auth.uid()) or public.es_admin());

create policy "tickets: crear propios" on public.tickets
  for insert with check (
    solicitante_id = (select auth.uid()) and estado = 'creado' and asignado_a is null
  );

create policy "tickets: admin actualiza" on public.tickets
  for update using (public.es_admin()) with check (public.es_admin());

-- Eventos: se ven si se puede ver el ticket; solo administración registra.
create policy "eventos: ver si ve el ticket" on public.ticket_eventos
  for select using (
    exists (
      select 1 from public.tickets t
      where t.id = ticket_id
        and (t.solicitante_id = (select auth.uid()) or public.es_admin())
    )
  );

create policy "eventos: admin registra" on public.ticket_eventos
  for insert with check (public.es_admin() and autor_id = (select auth.uid()));

-- Adjuntos: se ven si se puede ver el ticket; los sube quien puede verlo.
create policy "adjuntos: ver si ve el ticket" on public.ticket_adjuntos
  for select using (
    exists (
      select 1 from public.tickets t
      where t.id = ticket_id
        and (t.solicitante_id = (select auth.uid()) or public.es_admin())
    )
  );

create policy "adjuntos: subir si ve el ticket" on public.ticket_adjuntos
  for insert with check (
    subido_por = (select auth.uid())
    and exists (
      select 1 from public.tickets t
      where t.id = ticket_id
        and (t.solicitante_id = (select auth.uid()) or public.es_admin())
    )
  );

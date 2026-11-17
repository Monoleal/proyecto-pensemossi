-- =====================================================================
--  PLATAFORMA PSI · Esquema completo de la base de datos · v1.0
--  Módulos: Tickets, Banco de conocimiento, Inventario, Novedades y Avisos.
--
--  PARA UN PROYECTO DE SUPABASE NUEVO Y VACÍO (por ejemplo, el corporativo).
--  Ejecutar UNA sola vez en: Supabase → SQL Editor → New query → Run.
--
--  Es el ESTADO FINAL de los scripts históricos. Equivale a ejecutar, en
--  este orden: 03, 05, 06, 07, 08_tipos_ticket, 08_inventario, 09 y 10.
--  Esos archivos siguen siendo el historial; en un proyecto nuevo se usa
--  SOLO este.
--
--  Qué NO incluye:
--   · la tabla de práctica "tareas" (scripts 01, 02 y 04),
--   · el panel "Personal" (vive en la rama feature/personal).
--
--  Seguridad:
--   · Se niega a ejecutarse si la base ya tiene tablas de la plataforma,
--     para no tocar nunca una base con datos.
--   · Va dentro de una transacción: si algo falla, no queda nada a medias.
--
--  Cambios posteriores a la v1.0: NO se edita este archivo. Cada cambio de
--  base será un script nuevo y numerado (10_..., 11_...), que se aplica
--  primero en desarrollo y luego en producción.
-- =====================================================================

begin;

-- Protección: solo en una base sin las tablas de la plataforma
do $$
begin
  if to_regclass('public.perfiles') is not null or to_regclass('public.tickets') is not null then
    raise exception
      'Esta base ya tiene tablas de la plataforma. schema.sql es solo para un proyecto NUEVO y vacío.';
  end if;
end $$;

-- =====================================================================
--  TICKETS: tipos, perfiles, tickets, historial, adjuntos y seguridad
-- =====================================================================

-- ---------- Tipos enumerados (listas cerradas de valores) ----------
create type public.rol_usuario     as enum ('solicitante', 'administracion');
create type public.tipo_ticket     as enum ('solicitud', 'requerimiento', 'incidente');
create type public.estado_ticket   as enum ('creado', 'asignado', 'en_proceso', 'finalizado');
create type public.urgencia_ticket as enum ('baja', 'media', 'alta');
create type public.tipo_evento     as enum (
  'creacion', 'cambio_estado', 'asignacion', 'paso', 'comentario',
  'adjunto', 'cambio_urgencia', 'banco_conocimiento'
);

-- ---------- Perfiles (uno por persona que entra con Microsoft) ----------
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

-- ---------- Tickets ----------
-- Campos comunes en columnas; campos propios de cada formulario en "datos" (JSON).
-- El número visible (TCK-0001) se calcula en la aplicación a partir del id.
create table public.tickets (
  id              bigint generated always as identity primary key,
  tipo            public.tipo_ticket   not null,
  estado          public.estado_ticket not null default 'creado',
  titulo          text not null,
  descripcion     text not null,
  urgencia        public.urgencia_ticket,            -- solo aplica a requerimientos e incidentes
  datos           jsonb not null default '{}'::jsonb, -- campos específicos del formulario
  solicitante_id  uuid not null references public.perfiles (id),
  asignado_a      uuid references public.perfiles (id),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  finalizado_en   timestamptz,

  -- Requerimientos e incidentes exigen urgencia; las solicitudes no la tienen.
  constraint urgencia_segun_tipo check (
    (tipo in ('requerimiento', 'incidente') and urgencia is not null) or
    (tipo = 'solicitud' and urgencia is null)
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

-- ---------- Historial de eventos (quién hizo qué y cuándo) ----------
create table public.ticket_eventos (
  id         bigint generated always as identity primary key,
  ticket_id  bigint not null references public.tickets (id) on delete cascade,
  autor_id   uuid   not null references public.perfiles (id),
  tipo       public.tipo_evento not null,
  detalle    text,
  creado_en  timestamptz not null default now()
);

create index ticket_eventos_ticket_idx on public.ticket_eventos (ticket_id);

-- ---------- Adjuntos (el archivo vive en Supabase Storage) ----------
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

-- ---------- Seguridad (RLS) ----------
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

-- =====================================================================
--  NOVEDADES: punto rojo "algo nuevo pasó" en los tickets
-- =====================================================================

-- ---------- Última visita de cada persona a cada ticket ----------
create table if not exists public.ticket_lecturas (
  usuario_id  uuid   not null references public.perfiles (id) on delete cascade,
  ticket_id   bigint not null references public.tickets (id)  on delete cascade,
  visto_hasta timestamptz not null default now(),
  primary key (usuario_id, ticket_id)
);

-- El ticket se busca por ticket_id al borrarlo o limpiarlo; la clave primaria ya cubre usuario_id
create index if not exists ticket_lecturas_ticket_idx on public.ticket_lecturas (ticket_id);
-- Acelera "eventos de este ticket más nuevos que X"
create index if not exists ticket_eventos_ticket_fecha_idx on public.ticket_eventos (ticket_id, creado_en desc);

alter table public.ticket_lecturas enable row level security;

drop policy if exists "lecturas: ver propias" on public.ticket_lecturas;
create policy "lecturas: ver propias" on public.ticket_lecturas
  for select using (usuario_id = (select auth.uid()));

-- ---------- Marcar un ticket como visto ----------
-- Nunca retrocede la fecha (si llegan dos avisos desordenados, gana el más reciente).
create or replace function public.marcar_visto(
  p_usuario uuid,
  p_ticket  bigint,
  p_hasta   timestamptz default now()
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.ticket_lecturas as l (usuario_id, ticket_id, visto_hasta)
  values (p_usuario, p_ticket, p_hasta)
  on conflict (usuario_id, ticket_id)
  do update set visto_hasta = greatest(l.visto_hasta, excluded.visto_hasta);
$$;

-- ---------- Novedades de una persona (una fila por ticket con novedades) ----------
create or replace function public.novedades_usuario(p_usuario uuid)
returns table (
  ticket_id       bigint,
  cantidad        integer,
  como_solicitante boolean,   -- el ticket es suyo (cuenta para "Mis tickets")
  como_responsable boolean,   -- lo atiende ella/él (cuenta para el "Panel")
  ultimo_tipo     public.tipo_evento,
  ultimo_detalle  text,
  ultimo_autor    text,
  ultimo_en       timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with relevantes as (
    select
      e.id, e.ticket_id, e.tipo, e.detalle, e.creado_en,
      coalesce(p.nombre, p.correo) as autor,
      (t.solicitante_id = p_usuario
         and e.tipo in ('asignacion', 'cambio_estado', 'comentario', 'paso', 'adjunto')) as es_sol,
      (t.asignado_a = p_usuario
         and e.tipo in ('comentario', 'adjunto', 'cambio_urgencia')) as es_resp
    from public.ticket_eventos e
    join public.tickets t on t.id = e.ticket_id
    left join public.ticket_lecturas l on l.ticket_id = t.id and l.usuario_id = p_usuario
    left join public.perfiles p on p.id = e.autor_id
    where e.autor_id <> p_usuario                                -- lo que hace uno mismo no es novedad
      and e.creado_en > coalesce(l.visto_hasta, t.creado_en)     -- nunca abrió el ticket: desde que se creó
      and e.creado_en > now() - interval '60 days'               -- lo muy antiguo deja de ser "novedad" (y la consulta no crece con los años)
      and (t.solicitante_id = p_usuario or t.asignado_a = p_usuario)
  ),
  validos as (
    select * from relevantes where es_sol or es_resp
  )
  select
    v.ticket_id,
    count(*)::integer,
    bool_or(v.es_sol),
    bool_or(v.es_resp),
    (array_agg(v.tipo    order by v.creado_en desc, v.id desc))[1],
    (array_agg(v.detalle order by v.creado_en desc, v.id desc))[1],
    (array_agg(v.autor   order by v.creado_en desc, v.id desc))[1],
    max(v.creado_en)
  from validos v
  group by v.ticket_id;
$$;

-- Solo el backend (service_role) las puede llamar
revoke all on function public.marcar_visto(uuid, bigint, timestamptz)  from public, anon, authenticated;
revoke all on function public.novedades_usuario(uuid)                 from public, anon, authenticated;
grant execute on function public.marcar_visto(uuid, bigint, timestamptz) to service_role;
grant execute on function public.novedades_usuario(uuid)                 to service_role;

-- =====================================================================
--  ADJUNTOS: bucket privado de imágenes en Storage
-- =====================================================================

-- Bucket PRIVADO para las imágenes (nadie accede sin un enlace firmado temporal)
--    con límite de 5 MB y solo formatos de imagen seguros (sin SVG).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'adjuntos', 'adjuntos', false, 5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

-- =====================================================================
--  BANCO DE CONOCIMIENTO: tickets resueltos con #etiquetas
-- =====================================================================

-- ---------- Entradas del banco ----------
create table if not exists public.banco_entradas (
  id              bigint generated always as identity primary key,
  ticket_id       bigint not null unique references public.tickets (id) on delete cascade,
  resumen         text   not null,
  activo          boolean not null default true,        -- false = entrada retirada (no se borra)
  creado_por      uuid   not null references public.perfiles (id),
  editado_por     uuid   references public.perfiles (id),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint resumen_con_contenido check (char_length(btrim(resumen)) between 10 and 4000)
);

create index if not exists banco_entradas_activo_idx on public.banco_entradas (activo, creado_en desc);

drop trigger if exists banco_entradas_actualizado_en on public.banco_entradas;
create trigger banco_entradas_actualizado_en
  before update on public.banco_entradas
  for each row execute function public.tocar_actualizado_en();

-- ---------- Etiquetas: minúscula, sin tildes ni espacios ----------
-- Se guardan SIN el "#" (el # es solo de presentación). Ej.: vpn, impresora, correo-outlook
create table if not exists public.banco_etiquetas (
  id         bigint generated always as identity primary key,
  nombre     text not null unique,
  creado_en  timestamptz not null default now(),
  constraint etiqueta_normalizada check (nombre ~ '^[a-z0-9][a-z0-9_-]{1,29}$')
);

create table if not exists public.banco_entrada_etiquetas (
  entrada_id  bigint not null references public.banco_entradas (id) on delete cascade,
  etiqueta_id bigint not null references public.banco_etiquetas (id) on delete cascade,
  primary key (entrada_id, etiqueta_id)
);

create index if not exists banco_entrada_etiquetas_etiqueta_idx
  on public.banco_entrada_etiquetas (etiqueta_id);

-- ---------- Seguridad (RLS) ----------
-- El backend usa la llave service_role (se salta RLS); estas políticas protegen
-- el acceso directo con la llave pública: solo administración lee el banco.
alter table public.banco_entradas          enable row level security;
alter table public.banco_etiquetas         enable row level security;
alter table public.banco_entrada_etiquetas enable row level security;

drop policy if exists "banco: admin ve entradas" on public.banco_entradas;
create policy "banco: admin ve entradas" on public.banco_entradas
  for select using (public.es_admin());

drop policy if exists "banco: admin ve etiquetas" on public.banco_etiquetas;
create policy "banco: admin ve etiquetas" on public.banco_etiquetas
  for select using (public.es_admin());

drop policy if exists "banco: admin ve relaciones" on public.banco_entrada_etiquetas;
create policy "banco: admin ve relaciones" on public.banco_entrada_etiquetas
  for select using (public.es_admin());

-- ---------- Normalizar etiquetas ----------
-- "  #Fallas VPN " → "fallas-vpn". Quita tildes, #, espacios y signos raros.
create or replace function public.banco_normalizar_etiqueta(p_texto text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(
    regexp_replace(
      regexp_replace(
        translate(lower(btrim(coalesce(p_texto, ''))),
                  'áàäâãéèëêíìïîóòöôõúùüûñç',
                  'aaaaaeeeeiiiiooooouuuunc'),
        '^#+', ''),
      '[^a-z0-9_-]+', '-', 'g'),
    '-');
$$;

-- ---------- Guardar en el banco (y opcionalmente finalizar) ----------
-- p_finalizar = true  → pasa el ticket de "en_proceso" a "finalizado" y guarda la entrada.
-- p_finalizar = false → solo guarda (ticket ya finalizado, "Agregar al banco" después).
-- Si algo falla (resumen vacío, etiquetas inválidas, ticket ajeno...) NO se cambia nada.
create or replace function public.banco_guardar(
  p_ticket_id  bigint,
  p_autor_id   uuid,
  p_resumen    text,
  p_etiquetas  text[],
  p_finalizar  boolean
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket   public.tickets%rowtype;
  v_entrada  bigint;
  v_nombre   text;
  v_etiq_id  bigint;
  v_lista    text[] := '{}';
begin
  -- Solo administración
  if not exists (select 1 from public.perfiles where id = p_autor_id and rol = 'administracion') then
    raise exception 'Solo administración puede guardar en el banco de conocimiento';
  end if;

  select * into v_ticket from public.tickets where id = p_ticket_id for update;
  if not found then
    raise exception 'El ticket % no existe', p_ticket_id;
  end if;

  if exists (select 1 from public.banco_entradas where ticket_id = p_ticket_id) then
    raise exception 'Este ticket ya está en el banco de conocimiento';
  end if;

  -- Etiquetas: normalizar, quitar vacías y repetidas, máximo 5
  foreach v_nombre in array coalesce(p_etiquetas, '{}') loop
    v_nombre := public.banco_normalizar_etiqueta(v_nombre);
    if v_nombre <> '' and not (v_nombre = any (v_lista)) then
      v_lista := v_lista || v_nombre;
    end if;
  end loop;
  if coalesce(array_length(v_lista, 1), 0) = 0 then
    raise exception 'Agrega al menos una etiqueta';
  end if;
  if array_length(v_lista, 1) > 5 then
    raise exception 'Máximo 5 etiquetas por entrada';
  end if;

  -- Finalizar (misma regla que la aplicación: en proceso y solo el responsable)
  if p_finalizar then
    if v_ticket.estado <> 'en_proceso' or v_ticket.asignado_a is distinct from p_autor_id then
      raise exception 'Solo el responsable puede finalizar un ticket que esté en proceso';
    end if;
    update public.tickets
       set estado = 'finalizado', finalizado_en = now()
     where id = p_ticket_id;
    insert into public.ticket_eventos (ticket_id, autor_id, tipo, detalle)
    values (p_ticket_id, p_autor_id, 'cambio_estado', 'en_proceso → finalizado');
  elsif v_ticket.estado <> 'finalizado' then
    raise exception 'El ticket debe estar finalizado para agregarlo después';
  end if;

  -- Entrada + etiquetas (las nuevas se crean al vuelo)
  insert into public.banco_entradas (ticket_id, resumen, creado_por)
  values (p_ticket_id, btrim(p_resumen), p_autor_id)
  returning id into v_entrada;

  foreach v_nombre in array v_lista loop
    insert into public.banco_etiquetas (nombre) values (v_nombre)
    on conflict (nombre) do nothing;
    select id into v_etiq_id from public.banco_etiquetas where nombre = v_nombre;
    insert into public.banco_entrada_etiquetas (entrada_id, etiqueta_id) values (v_entrada, v_etiq_id);
  end loop;

  insert into public.ticket_eventos (ticket_id, autor_id, tipo, detalle)
  values (p_ticket_id, p_autor_id, 'banco_conocimiento',
          'Guardado en el banco: ' || (select string_agg('#' || x, ' ') from unnest(v_lista) x));

  return v_entrada;
end;
$$;

-- Solo el backend (service_role) puede llamarla; nadie con la llave pública.
revoke all on function public.banco_guardar(bigint, uuid, text, text[], boolean) from public, anon, authenticated;
grant execute on function public.banco_guardar(bigint, uuid, text, text[], boolean) to service_role;

-- =====================================================================
--  INVENTARIO: hardware, software y usuarios del inventario
-- =====================================================================

-- ---------- Usuarios del inventario ----------
-- OJO: no es lo mismo que "perfiles" (quienes entran a la aplicación). Aquí están las
-- personas y cuentas de área a las que se les asignan equipos y licencias.
create table if not exists public.inv_usuarios (
  id              bigint generated always as identity primary key,
  codigo          text not null unique,                       -- PSI-001 (se genera si no se envía)
  nombre          text not null,
  correo          text not null,
  cargo           text,
  tipo_cuenta     text not null default 'persona' check (tipo_cuenta in ('persona', 'area')),
  fecha_retiro    date,                                       -- fin de contrato = vigencia de sus licencias
  observaciones   text,
  activo          boolean not null default true,              -- false = retirado del inventario (no se borra)
  carga_id        bigint,                                     -- viene de una carga de Excel (ver más abajo)
  editado_por     uuid references public.perfiles (id),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint inv_usuarios_codigo_formato check (codigo ~ '^PSI-[0-9]{3,}$')
);
create unique index if not exists inv_usuarios_correo_idx on public.inv_usuarios (lower(correo));

-- ---------- Catálogo de licencias ----------
create table if not exists public.inv_licencias_catalogo (
  id              bigint generated always as identity primary key,
  codigo          text not null unique,                       -- LPSi-001
  nombre          text not null unique,
  tipo            text not null default 'pago'
                  check (tipo in ('pago', 'gratuita', 'prueba', 'sin_costo', 'sin_licencia')),
  valor_mensual   numeric(10, 2) not null default 0 check (valor_mensual >= 0),   -- USD por usuario
  observaciones   text,
  activo          boolean not null default true,
  carga_id        bigint,
  editado_por     uuid references public.perfiles (id),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint inv_catalogo_codigo_formato check (codigo ~ '^LPSi-[0-9]{3,}$')
);

-- ---------- Licencias asignadas ----------
-- Una fila por licencia entregada a un usuario. Las terminadas se conservan (fecha_fin).
create table if not exists public.inv_licencias (
  id               bigint generated always as identity primary key,
  usuario_id       bigint not null references public.inv_usuarios (id),
  licencia_id      bigint not null references public.inv_licencias_catalogo (id),
  fecha_asignacion date,                                      -- puede faltar (se completa luego)
  fecha_fin        date,                                      -- si se le quitó la licencia antes del fin de contrato
  observaciones    text,
  activo           boolean not null default true,
  carga_id         bigint,
  editado_por      uuid references public.perfiles (id),
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  constraint inv_licencias_fechas check (fecha_fin is null or fecha_asignacion is null or fecha_fin >= fecha_asignacion)
);
create index if not exists inv_licencias_usuario_idx on public.inv_licencias (usuario_id);
create index if not exists inv_licencias_licencia_idx on public.inv_licencias (licencia_id);

-- ---------- Equipos ----------
-- Una fila por asignación: un mismo serial puede repetirse si se reasigna a otra persona.
create table if not exists public.inv_equipos (
  id                 bigint generated always as identity primary key,
  serial             text not null,
  proveedor          text,
  usuario_id         bigint references public.inv_usuarios (id),
  descripcion        text,
  generacion         text,
  disco              text,
  sistema_operativo  text,
  tarifa_mensual     numeric(12, 2) check (tarifa_mensual is null or tarifa_mensual >= 0),   -- COP antes de IVA
  fecha_instalacion  date,
  fecha_cambio       date,
  fecha_retiro       date,
  fecha_devolucion   date,
  observaciones      text,
  activo             boolean not null default true,
  carga_id           bigint,
  editado_por        uuid references public.perfiles (id),
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  constraint inv_equipos_fechas check (fecha_retiro is null or fecha_instalacion is null or fecha_retiro >= fecha_instalacion)
);
create unique index if not exists inv_equipos_serial_instalacion_idx
  on public.inv_equipos (serial, fecha_instalacion);
-- Un equipo solo puede estar vigente en una asignación a la vez
create unique index if not exists inv_equipos_un_vigente_idx
  on public.inv_equipos (serial)
  where activo and fecha_retiro is null and fecha_cambio is null and fecha_devolucion is null;
create index if not exists inv_equipos_usuario_idx on public.inv_equipos (usuario_id);

-- ---------- Historial ----------
create table if not exists public.inv_eventos (
  id          bigint generated always as identity primary key,
  ambito      text not null check (ambito in ('hardware', 'software', 'usuarios')),
  entidad     text not null check (entidad in ('equipo', 'licencia', 'catalogo', 'usuario')),
  registro_id bigint,
  accion      text not null check (accion in ('creacion', 'edicion', 'retiro', 'reactivacion', 'carga')),
  etiqueta    text,                      -- "Equipo DSP-19484", "Natalia Dueñas · Azure"...
  campos      jsonb,                     -- { "tarifa_mensual": { "antes": 165000, "despues": 175000 } }
  detalle     text,                      -- para cargas de Excel: resumen
  autor_id    uuid references public.perfiles (id),
  creado_en   timestamptz not null default now()
);
create index if not exists inv_eventos_ambito_idx on public.inv_eventos (ambito, creado_en desc);

-- ---------- Mantenimiento automático ----------
-- 6a. "actualizado_en" siempre al día (función que ya existe desde el modelo de tickets)
do $$
declare t text;
begin
  foreach t in array array['inv_usuarios', 'inv_licencias_catalogo', 'inv_licencias', 'inv_equipos'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_actualizado_en', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.tocar_actualizado_en()',
                   t || '_actualizado_en', t);
  end loop;
end $$;

-- 6b. Código automático (PSI-099, LPSi-020...) cuando no se envía uno
create or replace function public.inv_asignar_codigo()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_siguiente int;
begin
  if new.codigo is null or btrim(new.codigo) = '' then
    perform pg_advisory_xact_lock(hashtext(tg_table_name));   -- evita códigos repetidos si dos personas crean a la vez
    execute format('select coalesce(max(substring(codigo from ''[0-9]+$'')::int), 0) + 1 from public.%I', tg_table_name)
      into v_siguiente;
    new.codigo := tg_argv[0] || lpad(v_siguiente::text, 3, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists inv_usuarios_codigo on public.inv_usuarios;
create trigger inv_usuarios_codigo before insert on public.inv_usuarios
  for each row execute function public.inv_asignar_codigo('PSI-');

drop trigger if exists inv_catalogo_codigo on public.inv_licencias_catalogo;
create trigger inv_catalogo_codigo before insert on public.inv_licencias_catalogo
  for each row execute function public.inv_asignar_codigo('LPSi-');

-- 6c. Historial automático
-- Texto que identifica el registro en el historial
create or replace function public.inv_etiqueta(p_tabla text, p_fila jsonb)
returns text
language sql
stable
set search_path = ''
as $$
  select case p_tabla
    when 'inv_equipos' then 'Equipo ' || (p_fila ->> 'serial')
    when 'inv_usuarios' then (p_fila ->> 'nombre') || ' (' || (p_fila ->> 'codigo') || ')'
    when 'inv_licencias_catalogo' then p_fila ->> 'nombre'
    when 'inv_licencias' then
      coalesce((select nombre from public.inv_usuarios where id = (p_fila ->> 'usuario_id')::bigint), '?')
      || ' · ' ||
      coalesce((select nombre from public.inv_licencias_catalogo where id = (p_fila ->> 'licencia_id')::bigint), '?')
  end;
$$;

-- Los campos que apuntan a otra tabla se guardan con el nombre legible, no con el id
create or replace function public.inv_valor_legible(p_campo text, p_valor jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when p_valor is null or p_valor = 'null'::jsonb then p_valor
    when p_campo = 'usuario_id' then
      to_jsonb((select nombre || ' (' || codigo || ')' from public.inv_usuarios where id = (p_valor #>> '{}')::bigint))
    when p_campo = 'licencia_id' then
      to_jsonb((select nombre from public.inv_licencias_catalogo where id = (p_valor #>> '{}')::bigint))
    else p_valor
  end;
$$;

create or replace function public.inv_auditar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ambito   text := tg_argv[0];
  v_entidad  text := tg_argv[1];
  v_nuevo    jsonb := to_jsonb(new);
  v_viejo    jsonb;
  v_campos   jsonb := '{}'::jsonb;
  v_clave    text;
  v_accion   text;
  v_ignorar  text[] := array['id', 'creado_en', 'actualizado_en', 'editado_por', 'carga_id', 'activo'];
begin
  -- Las cargas masivas de Excel las resume la aplicación en UN solo evento
  if new.carga_id is not null and (tg_op = 'INSERT' or new.carga_id is distinct from old.carga_id) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    insert into public.inv_eventos (ambito, entidad, registro_id, accion, etiqueta, autor_id)
    values (v_ambito, v_entidad, new.id, 'creacion', public.inv_etiqueta(tg_table_name, v_nuevo), new.editado_por);
    return new;
  end if;

  v_viejo := to_jsonb(old);
  for v_clave in select jsonb_object_keys(v_nuevo) loop
    continue when v_clave = any (v_ignorar);
    if (v_nuevo -> v_clave) is distinct from (v_viejo -> v_clave) then
      v_campos := v_campos || jsonb_build_object(
        v_clave,
        jsonb_build_object(
          'antes',   public.inv_valor_legible(v_clave, v_viejo -> v_clave),
          'despues', public.inv_valor_legible(v_clave, v_nuevo -> v_clave)
        )
      );
    end if;
  end loop;

  if new.activo is distinct from old.activo then
    v_accion := case when new.activo then 'reactivacion' else 'retiro' end;
  elsif v_campos = '{}'::jsonb then
    return new;                       -- no cambió nada que valga la pena registrar
  else
    v_accion := 'edicion';
  end if;

  insert into public.inv_eventos (ambito, entidad, registro_id, accion, etiqueta, campos, autor_id)
  values (v_ambito, v_entidad, new.id, v_accion, public.inv_etiqueta(tg_table_name, v_nuevo),
          case when v_campos = '{}'::jsonb then null else v_campos end, new.editado_por);
  return new;
end;
$$;

drop trigger if exists inv_usuarios_auditoria on public.inv_usuarios;
create trigger inv_usuarios_auditoria after insert or update on public.inv_usuarios
  for each row execute function public.inv_auditar('usuarios', 'usuario');

drop trigger if exists inv_catalogo_auditoria on public.inv_licencias_catalogo;
create trigger inv_catalogo_auditoria after insert or update on public.inv_licencias_catalogo
  for each row execute function public.inv_auditar('software', 'catalogo');

drop trigger if exists inv_licencias_auditoria on public.inv_licencias;
create trigger inv_licencias_auditoria after insert or update on public.inv_licencias
  for each row execute function public.inv_auditar('software', 'licencia');

drop trigger if exists inv_equipos_auditoria on public.inv_equipos;
create trigger inv_equipos_auditoria after insert or update on public.inv_equipos
  for each row execute function public.inv_auditar('hardware', 'equipo');

-- ---------- Seguridad (RLS) ----------
-- El backend usa la llave service_role (se salta RLS); estas políticas protegen el acceso
-- directo con la llave pública: solo administración puede LEER el inventario y nadie puede escribir.
do $$
declare t text;
begin
  foreach t in array array['inv_usuarios', 'inv_licencias_catalogo', 'inv_licencias', 'inv_equipos', 'inv_eventos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', 'inventario: admin ve ' || t, t);
    execute format('create policy %I on public.%I for select using (public.es_admin())', 'inventario: admin ve ' || t, t);
  end loop;
end $$;


-- =====================================================================
--  AVISOS: comunicados de administración visibles para todos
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


commit;

-- =====================================================================
--  DESPUÉS DE EJECUTAR (no forma parte de la transacción)
--
--  1) Comprobar que quedó todo (debe devolver 14 tablas):
--       select count(*) from information_schema.tables
--       where table_schema = 'public' and table_type = 'BASE TABLE';
--
--  2) Cuando entre cada persona por primera vez, un trigger le crea su
--     perfil como "solicitante". Los administradores se marcan UNA vez a
--     mano (reemplaza los correos y ejecuta):
--
--       update public.perfiles
--          set rol = 'administracion'
--        where lower(correo) in ('persona1@empresa.com', 'persona2@empresa.com');
-- =====================================================================

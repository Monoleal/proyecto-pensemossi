-- =====================================================================
--  08 · Inventario (Hardware y Software)
--  Ejecutar en Supabase → SQL Editor → New query → Run (una sola vez).
--
--  Qué crea:
--   · inv_usuarios            personas y cuentas de área (código PSI-###)
--   · inv_licencias_catalogo  catálogo de licencias con su valor mensual (LPSi-###)
--   · inv_licencias           licencia asignada a un usuario (con fecha de inicio y fin)
--   · inv_equipos             equipos alquilados (una fila por asignación a un usuario)
--   · inv_eventos             historial: quién cambió qué y cuándo
--
--  El historial se escribe SOLO, con triggers: cualquier alta, edición o retiro
--  queda registrado aunque se haga desde otro lugar. Los datos calculados
--  (meses cobrados, costos, estados) NO se guardan: los calcula la aplicación.
--
--  Solo administración puede consultar estas tablas. Es seguro ejecutarlo de nuevo.
-- =====================================================================

-- ---------- 1. Usuarios del inventario ----------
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

-- ---------- 2. Catálogo de licencias ----------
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

-- ---------- 3. Licencias asignadas ----------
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

-- ---------- 4. Equipos ----------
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

-- ---------- 5. Historial ----------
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

-- ---------- 6. Mantenimiento automático ----------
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

-- ---------- 7. Seguridad (RLS) ----------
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

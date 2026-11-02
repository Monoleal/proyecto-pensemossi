-- =====================================================================
--  08 · Panel "Personal": empleados, cargas de Excel y registro de cambios
--  Ejecutar UNA vez en Supabase → SQL Editor → New query → Run
--  (después de 07_permisos.sql).
-- =====================================================================

-- ---------- 1. Empleados (una fila por persona; el correo es la llave) ----------
create table public.empleados (
  id             bigint generated always as identity primary key,
  nombre         text not null,
  ods            text,
  contrato       text,
  fecha_ingreso  date,
  correo         text not null,
  activo         boolean not null default true,
  retirado_en    timestamptz,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- El correo no se repite (sin importar mayúsculas)
create unique index empleados_correo_uq on public.empleados (lower(correo));

create trigger empleados_actualizado_en
  before update on public.empleados
  for each row execute function public.tocar_actualizado_en();

-- ---------- 2. Cargas de Excel (quién subió qué y cuándo) ----------
create table public.personal_cargas (
  id             bigint generated always as identity primary key,
  autor_id       uuid not null references public.perfiles (id),
  nombre_archivo text,
  creado_en      timestamptz not null default now()
);

-- ---------- 3. Registro de cambios (alimenta el panel lateral y el punto rojo) ----------
-- Una fila por empleado afectado. "detalle" lista campo / valor anterior / valor nuevo.
-- El nombre y el correo se copian para que el registro siga siendo legible aunque cambien.
create table public.personal_cambios (
  id              bigint generated always as identity primary key,
  empleado_id     bigint not null references public.empleados (id),
  carga_id        bigint references public.personal_cargas (id),
  autor_id        uuid not null references public.perfiles (id),
  tipo            text not null check (tipo in ('alta', 'modificacion', 'baja', 'reactivacion')),
  empleado_nombre text not null,
  empleado_correo text not null,
  detalle         jsonb not null default '[]'::jsonb,
  creado_en       timestamptz not null default now()
);

create index personal_cambios_fecha_idx on public.personal_cambios (creado_en desc);
create index personal_cambios_empleado_idx on public.personal_cambios (empleado_id);

-- ---------- 4. Última vez que cada usuario revisó los cambios ----------
create table public.personal_lecturas (
  perfil_id   uuid primary key references public.perfiles (id) on delete cascade,
  visto_hasta timestamptz not null default now()
);

-- ---------- 5. Seguridad (RLS) ----------
alter table public.empleados         enable row level security;
alter table public.personal_cargas   enable row level security;
alter table public.personal_cambios  enable row level security;
alter table public.personal_lecturas enable row level security;

create policy "empleados: ver con permiso" on public.empleados
  for select using (public.tiene_permiso('personal_ver'));

create policy "cambios: ver con permiso" on public.personal_cambios
  for select using (public.tiene_permiso('personal_ver'));

create policy "cargas: ver con permiso de carga" on public.personal_cargas
  for select using (public.tiene_permiso('personal_cargar'));

create policy "lecturas: solo las propias" on public.personal_lecturas
  for select using (perfil_id = (select auth.uid()));

-- Nadie escribe directamente: las altas, cambios y bajas pasan por la función de abajo
-- (que ejecuta el backend con la llave de servicio).

-- ---------- 6. Aplicar (o simular) una carga de Excel, todo o nada ----------
-- p_filas: arreglo JSON de {nombre, ods, contrato, fecha_ingreso, correo} ya validadas.
-- p_retirar: marca como retirados a los activos que NO aparecen en el archivo.
-- p_aplicar = false  → solo calcula qué cambiaría (vista previa), no escribe nada.
-- p_aplicar = true   → escribe empleados + registro de cambios en una sola transacción.
create or replace function public.personal_cargar(
  p_autor    uuid,
  p_archivo  text,
  p_filas    jsonb,
  p_retirar  boolean,
  p_aplicar  boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  f          jsonb;
  e          public.empleados;
  v_correo   text;
  v_nombre   text;
  v_ods      text;
  v_contrato text;
  v_fecha    date;
  v_campo    text;
  v_antes    text;
  v_despues  text;
  v_cambios  jsonb;
  v_detalle  jsonb := '[]'::jsonb;
  v_correos  text[] := '{}';
  v_carga    bigint;
  v_tipo     text;
  n_nuevos        int := 0;
  n_modificados   int := 0;
  n_reactivados   int := 0;
  n_retirados     int := 0;
  n_sin_cambios   int := 0;
begin
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 then
    raise exception 'El archivo no tiene filas para cargar';
  end if;

  if p_aplicar then
    -- Una sola carga a la vez: evita que dos personas se pisen
    perform pg_advisory_xact_lock(hashtext('personal_cargar'));
    insert into public.personal_cargas (autor_id, nombre_archivo)
    values (p_autor, p_archivo)
    returning id into v_carga;
  end if;

  for f in select value from jsonb_array_elements(p_filas) loop
    v_correo   := lower(btrim(f ->> 'correo'));
    v_nombre   := btrim(f ->> 'nombre');
    v_ods      := nullif(btrim(coalesce(f ->> 'ods', '')), '');
    v_contrato := nullif(btrim(coalesce(f ->> 'contrato', '')), '');
    v_fecha    := nullif(btrim(coalesce(f ->> 'fecha_ingreso', '')), '')::date;
    v_correos  := v_correos || v_correo;

    select * into e from public.empleados where lower(correo) = v_correo;

    if not found then
      -- Persona nueva
      n_nuevos := n_nuevos + 1;
      v_detalle := v_detalle || jsonb_build_object(
        'tipo', 'alta', 'nombre', v_nombre, 'correo', v_correo, 'cambios', '[]'::jsonb);
      if p_aplicar then
        insert into public.empleados (nombre, ods, contrato, fecha_ingreso, correo)
        values (v_nombre, v_ods, v_contrato, v_fecha, v_correo)
        returning * into e;
        insert into public.personal_cambios
          (empleado_id, carga_id, autor_id, tipo, empleado_nombre, empleado_correo, detalle)
        values (e.id, v_carga, p_autor, 'alta', v_nombre, v_correo, '[]'::jsonb);
      end if;
    else
      -- Ya existe: ¿qué campos cambian?
      v_cambios := '[]'::jsonb;
      foreach v_campo in array array['nombre', 'ods', 'contrato', 'fecha_ingreso'] loop
        v_antes   := to_jsonb(e) ->> v_campo;
        v_despues := case v_campo
          when 'nombre'        then v_nombre
          when 'ods'           then v_ods
          when 'contrato'      then v_contrato
          when 'fecha_ingreso' then to_char(v_fecha, 'YYYY-MM-DD')
        end;
        if v_antes is distinct from v_despues then
          v_cambios := v_cambios || jsonb_build_object(
            'campo', v_campo, 'antes', v_antes, 'despues', v_despues);
        end if;
      end loop;

      if not e.activo then
        v_tipo := 'reactivacion';
        n_reactivados := n_reactivados + 1;
      elsif jsonb_array_length(v_cambios) > 0 then
        v_tipo := 'modificacion';
        n_modificados := n_modificados + 1;
      else
        v_tipo := null;
        n_sin_cambios := n_sin_cambios + 1;
      end if;

      if v_tipo is not null then
        v_detalle := v_detalle || jsonb_build_object(
          'tipo', v_tipo, 'nombre', v_nombre, 'correo', v_correo, 'cambios', v_cambios);
        if p_aplicar then
          update public.empleados
             set nombre = v_nombre, ods = v_ods, contrato = v_contrato,
                 fecha_ingreso = v_fecha, activo = true, retirado_en = null
           where id = e.id;
          insert into public.personal_cambios
            (empleado_id, carga_id, autor_id, tipo, empleado_nombre, empleado_correo, detalle)
          values (e.id, v_carga, p_autor, v_tipo, v_nombre, v_correo, v_cambios);
        end if;
      end if;
    end if;
  end loop;

  -- Activos que no aparecen en el archivo → retirados
  if p_retirar then
    for e in
      select * from public.empleados
       where activo and lower(correo) <> all (v_correos)
    loop
      n_retirados := n_retirados + 1;
      v_detalle := v_detalle || jsonb_build_object(
        'tipo', 'baja', 'nombre', e.nombre, 'correo', lower(e.correo), 'cambios', '[]'::jsonb);
      if p_aplicar then
        update public.empleados set activo = false, retirado_en = now() where id = e.id;
        insert into public.personal_cambios
          (empleado_id, carga_id, autor_id, tipo, empleado_nombre, empleado_correo, detalle)
        values (e.id, v_carga, p_autor, 'baja', e.nombre, lower(e.correo), '[]'::jsonb);
      end if;
    end loop;
  end if;

  return jsonb_build_object(
    'nuevos', n_nuevos,
    'modificados', n_modificados,
    'reactivados', n_reactivados,
    'retirados', n_retirados,
    'sin_cambios', n_sin_cambios,
    'detalle', v_detalle
  );
end;
$$;

-- Esta función escribe datos: solo el backend (llave de servicio) puede ejecutarla.
-- Sin esto, cualquier usuario podría llamarla directamente desde el navegador.
revoke all on function public.personal_cargar(uuid, text, jsonb, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.personal_cargar(uuid, text, jsonb, boolean, boolean)
  to service_role;

-- =====================================================================
--  09 · Panel "Personal": edición desde la plataforma y exportación
--  Ejecutar UNA vez en Supabase → SQL Editor → New query → Run
--  (después de 07 y 08).
--
--  Qué agrega:
--    · personal_editar         modifica una persona (con control de edición simultánea)
--    · personal_agregar        agrega una persona a mano
--    · personal_cambiar_estado retira o reactiva a una persona
--    · personal_exportaciones  registro de quién exportó y cuándo
--    · personal_cargar         (se reemplaza) ahora marca en la vista previa a las personas
--                              cuyo último cambio fue hecho a mano, para que una carga de
--                              Excel no las pise sin que se note
--
--  Control de edición simultánea: cada persona tiene "actualizado_en". Quien edita envía
--  la versión que vio; si en la base ya es otra (alguien guardó antes), se rechaza.
-- =====================================================================

-- ---------- 1. Registro de exportaciones ----------
create table public.personal_exportaciones (
  id         bigint generated always as identity primary key,
  perfil_id  uuid not null references public.perfiles (id),
  estado     text not null,   -- activos | retirados | todos
  consulta   text,            -- texto de búsqueda aplicado (si había)
  filas      int  not null,
  creado_en  timestamptz not null default now()
);

alter table public.personal_exportaciones enable row level security;
-- Sin políticas: solo el backend (llave de servicio) escribe y lee este registro.

-- ---------- 2. Editar una persona ----------
-- Los errores "esperados" llevan un código en "hint" para que el backend responda bien:
-- conflicto, no_encontrado, retirado, sin_cambios, invalido, duplicado.
create or replace function public.personal_editar(
  p_autor    uuid,
  p_id       bigint,
  p_version  timestamptz,
  p_nombre   text,
  p_ods      text,
  p_contrato text,
  p_fecha    date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  e          public.empleados;
  v_nombre   text := btrim(coalesce(p_nombre, ''));
  v_ods      text := nullif(btrim(coalesce(p_ods, '')), '');
  v_contrato text := nullif(btrim(coalesce(p_contrato, '')), '');
  v_campo    text;
  v_antes    text;
  v_despues  text;
  v_cambios  jsonb := '[]'::jsonb;
begin
  if length(v_nombre) < 2 then
    raise exception 'El nombre es obligatorio' using errcode = 'P0001', hint = 'invalido';
  end if;

  select * into e from public.empleados where id = p_id for update;
  if not found then
    raise exception 'La persona no existe' using errcode = 'P0001', hint = 'no_encontrado';
  end if;
  if e.actualizado_en <> p_version then
    raise exception 'Alguien más modificó a esta persona mientras la editabas. Se recargaron los datos; vuelve a intentarlo.'
      using errcode = 'P0001', hint = 'conflicto';
  end if;
  if not e.activo then
    raise exception 'La persona está retirada: reactívala antes de editarla'
      using errcode = 'P0001', hint = 'retirado';
  end if;

  foreach v_campo in array array['nombre', 'ods', 'contrato', 'fecha_ingreso'] loop
    v_antes   := to_jsonb(e) ->> v_campo;
    v_despues := case v_campo
      when 'nombre'        then v_nombre
      when 'ods'           then v_ods
      when 'contrato'      then v_contrato
      when 'fecha_ingreso' then to_char(p_fecha, 'YYYY-MM-DD')
    end;
    if v_antes is distinct from v_despues then
      v_cambios := v_cambios || jsonb_build_object('campo', v_campo, 'antes', v_antes, 'despues', v_despues);
    end if;
  end loop;

  if jsonb_array_length(v_cambios) = 0 then
    raise exception 'No hay cambios para guardar' using errcode = 'P0001', hint = 'sin_cambios';
  end if;

  update public.empleados
     set nombre = v_nombre, ods = v_ods, contrato = v_contrato, fecha_ingreso = p_fecha
   where id = p_id
   returning * into e;

  insert into public.personal_cambios
    (empleado_id, carga_id, autor_id, tipo, empleado_nombre, empleado_correo, detalle)
  values (e.id, null, p_autor, 'modificacion', e.nombre, lower(e.correo), v_cambios);

  return to_jsonb(e);
end;
$$;

-- ---------- 3. Agregar una persona a mano ----------
create or replace function public.personal_agregar(
  p_autor    uuid,
  p_nombre   text,
  p_ods      text,
  p_contrato text,
  p_fecha    date,
  p_correo   text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  e          public.empleados;
  v_correo   text := lower(btrim(coalesce(p_correo, '')));
  v_nombre   text := btrim(coalesce(p_nombre, ''));
begin
  if length(v_nombre) < 2 then
    raise exception 'El nombre es obligatorio' using errcode = 'P0001', hint = 'invalido';
  end if;
  if v_correo !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'El correo no es válido' using errcode = 'P0001', hint = 'invalido';
  end if;

  -- Se serializa con las cargas de Excel para que no choquen
  perform pg_advisory_xact_lock(hashtext('personal_cargar'));

  select * into e from public.empleados where lower(correo) = v_correo;
  if found then
    if e.activo then
      raise exception 'Ya existe una persona activa con ese correo'
        using errcode = 'P0001', hint = 'duplicado';
    end if;
    raise exception 'Ya existe una persona con ese correo, pero está retirada: reactívala desde la lista'
      using errcode = 'P0001', hint = 'retirado';
  end if;

  insert into public.empleados (nombre, ods, contrato, fecha_ingreso, correo)
  values (
    v_nombre,
    nullif(btrim(coalesce(p_ods, '')), ''),
    nullif(btrim(coalesce(p_contrato, '')), ''),
    p_fecha,
    v_correo
  )
  returning * into e;

  insert into public.personal_cambios
    (empleado_id, carga_id, autor_id, tipo, empleado_nombre, empleado_correo, detalle)
  values (e.id, null, p_autor, 'alta', e.nombre, v_correo, '[]'::jsonb);

  return to_jsonb(e);
end;
$$;

-- ---------- 4. Retirar o reactivar ----------
create or replace function public.personal_cambiar_estado(
  p_autor    uuid,
  p_id       bigint,
  p_version  timestamptz,
  p_activo   boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.empleados;
begin
  select * into e from public.empleados where id = p_id for update;
  if not found then
    raise exception 'La persona no existe' using errcode = 'P0001', hint = 'no_encontrado';
  end if;
  if e.actualizado_en <> p_version then
    raise exception 'Alguien más modificó a esta persona mientras tanto. Se recargaron los datos; vuelve a intentarlo.'
      using errcode = 'P0001', hint = 'conflicto';
  end if;
  if e.activo = p_activo then
    if p_activo then
      raise exception 'La persona ya está activa' using errcode = 'P0001', hint = 'sin_cambios';
    end if;
    raise exception 'La persona ya está retirada' using errcode = 'P0001', hint = 'sin_cambios';
  end if;

  update public.empleados
     set activo = p_activo,
         retirado_en = case when p_activo then null else now() end
   where id = p_id
   returning * into e;

  insert into public.personal_cambios
    (empleado_id, carga_id, autor_id, tipo, empleado_nombre, empleado_correo, detalle)
  values (
    e.id, null, p_autor,
    case when p_activo then 'reactivacion' else 'baja' end,
    e.nombre, lower(e.correo), '[]'::jsonb
  );

  return to_jsonb(e);
end;
$$;

-- ---------- 5. Carga de Excel: marcar a quienes fueron editados a mano ----------
-- Igual que en 08, más la clave "manual" en cada elemento del detalle: verdadero si el
-- último cambio registrado de esa persona se hizo a mano (sin carga de Excel). Así la
-- vista previa puede avisar "esta carga sobrescribiría una edición manual".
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
  v_manual   boolean;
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
      n_nuevos := n_nuevos + 1;
      v_detalle := v_detalle || jsonb_build_object(
        'tipo', 'alta', 'nombre', v_nombre, 'correo', v_correo,
        'cambios', '[]'::jsonb, 'manual', false);
      if p_aplicar then
        insert into public.empleados (nombre, ods, contrato, fecha_ingreso, correo)
        values (v_nombre, v_ods, v_contrato, v_fecha, v_correo)
        returning * into e;
        insert into public.personal_cambios
          (empleado_id, carga_id, autor_id, tipo, empleado_nombre, empleado_correo, detalle)
        values (e.id, v_carga, p_autor, 'alta', v_nombre, v_correo, '[]'::jsonb);
      end if;
    else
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
        select coalesce(
          (select c.carga_id is null from public.personal_cambios c
            where c.empleado_id = e.id order by c.creado_en desc, c.id desc limit 1),
          false) into v_manual;
        v_detalle := v_detalle || jsonb_build_object(
          'tipo', v_tipo, 'nombre', v_nombre, 'correo', v_correo,
          'cambios', v_cambios, 'manual', v_manual);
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

  if p_retirar then
    for e in
      select * from public.empleados
       where activo and lower(correo) <> all (v_correos)
    loop
      n_retirados := n_retirados + 1;
      select coalesce(
        (select c.carga_id is null from public.personal_cambios c
          where c.empleado_id = e.id order by c.creado_en desc, c.id desc limit 1),
        false) into v_manual;
      v_detalle := v_detalle || jsonb_build_object(
        'tipo', 'baja', 'nombre', e.nombre, 'correo', lower(e.correo),
        'cambios', '[]'::jsonb, 'manual', v_manual);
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

-- ---------- 6. Solo el backend puede ejecutar estas funciones ----------
revoke all on function public.personal_editar(uuid, bigint, timestamptz, text, text, text, date)
  from public, anon, authenticated;
revoke all on function public.personal_agregar(uuid, text, text, text, date, text)
  from public, anon, authenticated;
revoke all on function public.personal_cambiar_estado(uuid, bigint, timestamptz, boolean)
  from public, anon, authenticated;
revoke all on function public.personal_cargar(uuid, text, jsonb, boolean, boolean)
  from public, anon, authenticated;

grant execute on function public.personal_editar(uuid, bigint, timestamptz, text, text, text, date) to service_role;
grant execute on function public.personal_agregar(uuid, text, text, text, date, text) to service_role;
grant execute on function public.personal_cambiar_estado(uuid, bigint, timestamptz, boolean) to service_role;
grant execute on function public.personal_cargar(uuid, text, jsonb, boolean, boolean) to service_role;

-- ---------------------------------------------------------------------
--  Permisos para el demo (reemplaza el correo y ejecuta):
--
--  insert into public.perfil_permisos (perfil_id, permiso)
--  select id, p
--  from public.perfiles,
--       unnest(array['personal_editar','personal_exportar']::public.permiso_app[]) as p
--  where correo = 'admin@prueba.com'
--  on conflict do nothing;
-- ---------------------------------------------------------------------

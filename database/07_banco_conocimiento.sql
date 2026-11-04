-- =====================================================================
--  07 · Banco de conocimiento (tickets resueltos con #etiquetas)
--  Ejecutar en Supabase → SQL Editor → New query → Run (una sola vez).
--
--  Qué crea:
--   · banco_entradas            una entrada por ticket (resumen de la solución)
--   · banco_etiquetas           catálogo de #etiquetas (normalizadas)
--   · banco_entrada_etiquetas   relación entrada ↔ etiquetas
--   · banco_guardar(...)        función que finaliza el ticket Y guarda la entrada
--                               en UNA sola operación (o se hace todo, o nada)
--   · evento 'banco_conocimiento' para el historial del ticket
--
--  Es seguro ejecutarlo de nuevo: usa "if not exists" / "or replace".
--  Aplica a TODOS los tickets (técnicos y administrativos).
-- =====================================================================

-- ---------- 1. Nuevo tipo de evento para el historial ----------
alter type public.tipo_evento add value if not exists 'banco_conocimiento';

-- ---------- 2. Entradas del banco ----------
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

-- ---------- 3. Etiquetas: minúscula, sin tildes ni espacios ----------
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

-- ---------- 4. Seguridad (RLS) ----------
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

-- ---------- 5. Normalizar etiquetas ----------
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

-- ---------- 6. Guardar en el banco (y opcionalmente finalizar) ----------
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

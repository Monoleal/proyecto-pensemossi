-- =====================================================================
--  09 · Novedades de tickets (punto rojo "algo nuevo pasó")
--  Ejecutar en Supabase → SQL Editor → New query → Run (una sola vez;
--  se puede repetir sin problema).
--
--  Cómo funciona: se guarda hasta cuándo vio cada persona cada ticket
--  (ticket_lecturas). Una "novedad" es un evento de OTRA persona, más
--  nuevo que esa fecha. Todo se calcula con lo que ya existe (el
--  historial), así nunca se desincroniza.
--
--   · Solicitante:  le avisa cuando administración acepta, cambia el estado,
--                   comenta, registra un paso o adjunta una imagen.
--   · Responsable (administrador que atiende el ticket): le avisa cuando el
--                   solicitante o alguien más comenta, adjunta una imagen o
--                   cambia la urgencia.
-- =====================================================================

-- ---------- 1. Última visita de cada persona a cada ticket ----------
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

-- ---------- 2. Marcar un ticket como visto ----------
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

-- ---------- 3. Novedades de una persona (una fila por ticket con novedades) ----------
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

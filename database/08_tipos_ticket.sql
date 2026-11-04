-- =====================================================================
--  08 · Tres tipos de ticket: solicitud, requerimiento e incidente
--  Ejecutar en Supabase → SQL Editor → New query → Run (UNA sola vez).
--
--  ⚠ ESTE SCRIPT BORRA TODOS LOS TICKETS DE PRUEBA (con su historial,
--    adjuntos y entradas del banco de conocimiento) y reinicia la
--    numeración: el próximo ticket será TCK-0001.
--    Los usuarios (perfiles) NO se tocan.
--
--  Qué cambia:
--   · tipo de ticket:  administrativo / tecnico  →  solicitud / requerimiento / incidente
--   · regla de urgencia: requerimiento e incidente la exigen; solicitud no la tiene.
--
--  Se ejecuta como una sola operación: si algo falla, no se cambia nada.
-- =====================================================================
begin;

-- 1. Limpieza de datos de prueba (el CASCADE vacía también eventos, adjuntos y banco)
truncate table public.tickets, public.banco_etiquetas restart identity cascade;

-- 2. Nueva lista de tipos (Postgres no deja quitar valores de una lista, se crea una nueva)
alter table public.tickets drop constraint urgencia_segun_tipo;

create type public.tipo_ticket_nuevo as enum ('solicitud', 'requerimiento', 'incidente');

alter table public.tickets
  alter column tipo type public.tipo_ticket_nuevo
  using (
    case tipo::text
      when 'administrativo' then 'solicitud'
      else 'requerimiento'
    end
  )::public.tipo_ticket_nuevo;

drop type public.tipo_ticket;
alter type public.tipo_ticket_nuevo rename to tipo_ticket;

-- 3. Regla de urgencia con los tipos nuevos
alter table public.tickets add constraint urgencia_segun_tipo check (
  (tipo in ('requerimiento', 'incidente') and urgencia is not null) or
  (tipo = 'solicitud' and urgencia is null)
);

commit;

-- Nota: las imágenes de los tickets borrados siguen en Supabase → Storage → bucket de adjuntos.
-- Para liberar espacio, vacía ese bucket desde el panel de Supabase (opcional).

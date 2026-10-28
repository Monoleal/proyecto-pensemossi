-- =====================================================================
--  06 · Nuevo tipo de evento: cambio de urgencia
--  Ejecutar en Supabase → SQL Editor → New query → Run.
--  Permite que el historial registre cuándo un administrador cambia la
--  urgencia de un ticket técnico.
-- =====================================================================
alter type public.tipo_evento add value if not exists 'cambio_urgencia';

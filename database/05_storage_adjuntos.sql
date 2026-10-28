-- Ejecutar en Supabase > SQL Editor > Run

-- 1) Bucket PRIVADO para las imágenes (nadie accede sin un enlace firmado temporal)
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

-- 2) Nuevo tipo de evento para el historial: "adjunto"
alter type public.tipo_evento add value if not exists 'adjunto';

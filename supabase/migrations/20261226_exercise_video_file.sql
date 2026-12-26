-- Videos propios por ejercicio (dic-2026). MP4 H.264 720p sin audio, subidos
-- desde la PC del coach con scripts/upload-exercise-videos.mjs. Prioridad en
-- Entrenar y Mi Rutina: video propio → GIF → YouTube → nada
-- (components/client/exercise-demo.tsx).
--
-- Correr a mano en el SQL Editor del Dashboard de Supabase. Se puede correr
-- más de una vez.

-- 1) Columna: URL pública del video en el bucket exercise-videos (con
--    ?v=<huella del archivo> para que un reemplazo no quede en caché).
--    NULL = sin video propio.
--    No lleva GRANT: es una columna de una tabla existente, los grants y las
--    policies de exercises ya la cubren (la regla de GRANT es para tablas
--    nuevas).
alter table public.exercises
  add column if not exists video_file_url text;

-- 2) Bucket público: cualquiera con la URL puede ver el video (igual que
--    exercise-gifs), solo video/mp4, hasta 10 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-videos', 'exercise-videos', true, 10485760, array['video/mp4'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 3) Escritura: a propósito NO se crea ninguna policy sobre storage.objects
--    para este bucket. Sin policy de INSERT/UPDATE/DELETE, authenticated y
--    anon no pueden subir, reemplazar ni borrar; solo el service_role (que
--    saltea RLS) desde el script. La lectura no necesita policy: el bucket
--    es público y se sirve por /storage/v1/object/public/.

-- Verificación
-- (a) La columna existe: 1 fila, text, nullable YES
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'exercises'
  and column_name = 'video_file_url';

-- (b) El bucket: 1 fila, public = true, 10485760, {video/mp4}
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'exercise-videos';

-- (c) Policies que mencionen el bucket: tiene que devolver 0 filas
select policyname, cmd, roles
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and (coalesce(qual, '') ilike '%exercise-videos%'
       or coalesce(with_check, '') ilike '%exercise-videos%');

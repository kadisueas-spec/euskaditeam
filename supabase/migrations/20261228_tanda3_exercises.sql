-- Tanda 3 de videos (dic-2026): 4 ejercicios nuevos, propios del coach, con
-- ID fijo (los usa scripts/exercise-videos-map.json). Cada uno copia las
-- columnas de su ejercicio plantilla (grupo muscular, músculos secundarios,
-- tipo de registro, por lado, GIF, video de YouTube), salvo lo que se
-- indica abajo. El video propio lo completa después el script de subida.
--
-- Idempotente: si el ID ya existe, no lo toca. Solo INSERT: sin GRANT.
-- Correr a mano en el SQL Editor del Dashboard de Supabase.
insert into public.exercises (
  id, coach_id, name, description, video_url, video_thumbnail_url,
  muscle_group, secondary_muscles, equipment, movement_pattern,
  technique_tips, common_mistakes, is_active, gif_url,
  tracking_type, per_side, assistance_unit, cardio_scale, video_file_url
)
select
  n.id,
  '85dc8c1c-7f3d-49cf-a91a-1be4e4e2c550'::uuid,
  n.name,
  null,
  t.video_url,
  t.video_thumbnail_url,
  t.muscle_group,
  t.secondary_muscles,
  coalesce(n.equipment, t.equipment),  -- null = el mismo de la plantilla
  'Aislamiento',
  null,
  null,
  true,
  t.gif_url,
  t.tracking_type,
  t.per_side,
  t.assistance_unit,
  t.cardio_scale,
  null
from (
  values
    ('ac361886-0286-4bb8-93d2-f5bb6ebeff82'::uuid, 'Curl predicador con mancuerna',  'Mancuerna', 'cf687f21-1dbf-427c-8bb5-9e1b2dea7a75'::uuid),
    ('9093adfc-d54a-4eee-8ad4-0e058b2186b2'::uuid, 'Pájaros en máquina',             'Máquina',   '2f721e5c-028e-4dd3-a05f-f799985222c1'::uuid),
    ('b9009090-d1fa-4b87-bf24-f22535b420ce'::uuid, 'Cierres en máquina',             'Máquina',   '21025e04-ea36-4764-984e-932e36d73c13'::uuid),
    ('cb4165de-74fc-4d73-9385-34b8d4464a97'::uuid, 'Extensión de tríceps Katana',    null,        '36b58526-d840-4f0d-a6a0-ee9e3af6deee'::uuid)
) as n(id, name, equipment, template_id)
join public.exercises t on t.id = n.template_id
on conflict (id) do nothing;

-- Verificación: tienen que salir 4 filas (si falta una, su plantilla no existe).
select id, name, muscle_group, secondary_muscles, equipment, movement_pattern,
       tracking_type, per_side, is_active, coach_id, gif_url, video_url, video_file_url
from public.exercises
where id in (
  'ac361886-0286-4bb8-93d2-f5bb6ebeff82',
  '9093adfc-d54a-4eee-8ad4-0e058b2186b2',
  'b9009090-d1fa-4b87-bf24-f22535b420ce',
  'cb4165de-74fc-4d73-9385-34b8d4464a97'
)
order by name;

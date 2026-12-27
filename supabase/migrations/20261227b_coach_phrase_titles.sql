-- Tarjetas del profe (dic-2026): título corto y grande por frase ("Subileee")
-- además del texto. Nullable: una frase sin título muestra solo el texto.
-- Correr a mano en el SQL Editor del Dashboard de Supabase, DESPUÉS de
-- 20261227_coach_cards.sql. Se puede correr más de una vez.

alter table public.coach_phrases
  add column if not exists title text;

alter table public.coach_phrases drop constraint if exists coach_phrases_title_check;
alter table public.coach_phrases
  add constraint coach_phrases_title_check
    check (title is null or char_length(title) between 1 and 60);

-- Las 6 frases actuales del coach: se separan en título + texto. Se buscan
-- por el texto viejo, así correrla dos veces no cambia nada.
update public.coach_phrases p
set title = v.new_title,
    text  = v.new_text
from (values
  ('Es tu primera serie de hoy, reventá tus límites',
   'Reventá tus límites', 'Es tu primera serie de hoy'),
  ('Reventá hoy',
   'Reventá hoy', 'Es tu primera serie de hoy'),
  ('Reventá este entrenamiento',
   'Reventá este entrenamiento', 'Es tu primera serie de hoy'),
  ('Dalo todo hoy',
   'Dalo todo hoy', 'Es tu primera serie de hoy'),
  ('Primera serie de este ejercicio, hacé todas las que puedas y rompela',
   'Rompela', 'Primera serie de este ejercicio, hacé todas las que puedas'),
  ('Subileee, ese peso no es nada para vos, no te limites',
   'Subileee', 'Ese peso no es nada para vos, no te limites')
) as v(old_text, new_title, new_text)
where p.coach_id = '85dc8c1c-7f3d-49cf-a91a-1be4e4e2c550'
  and p.text = v.old_text
  and p.title is null;

notify pgrst, 'reload schema';

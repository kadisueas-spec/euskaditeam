-- Tarjetas del profe (dic-2026): frases del coach que aparecen durante el
-- entrenamiento del alumno, antes de la serie y después de guardarla.
-- Correr a mano en el SQL Editor del Dashboard de Supabase. Se puede correr
-- más de una vez.

-- ---------------------------------------------------------------------
-- 1) Frases: varias variantes por situación y por nivel, de cada coach.
-- ---------------------------------------------------------------------
create table if not exists public.coach_phrases (
  id         uuid primary key default gen_random_uuid(),
  coach_id   uuid not null references public.profiles(id) on delete cascade,
  situation  text not null check (situation in
               ('first_set_workout', 'first_set_exercise', 'reps_above_max', 'reps_below_min')),
  level      text not null check (level in ('soft', 'normal', 'intense')),
  text       text not null check (char_length(text) between 1 and 200),
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists coach_phrases_lookup
  on public.coach_phrases (coach_id, situation, level)
  where is_active;

drop trigger if exists update_coach_phrases_updated_at on public.coach_phrases;
create trigger update_coach_phrases_updated_at
  before update on public.coach_phrases
  for each row execute function public.update_updated_at();

alter table public.coach_phrases enable row level security;

drop policy if exists "Coach manages own phrases" on public.coach_phrases;
create policy "Coach manages own phrases" on public.coach_phrases
  for all
  using (coach_id = auth.uid())
  with check (coach_id = auth.uid());

-- El alumno solo lee las frases activas de SU coach.
drop policy if exists "Client reads coach phrases" on public.coach_phrases;
create policy "Client reads coach phrases" on public.coach_phrases
  for select
  using (
    is_active
    and exists (
      select 1 from public.clients c
      where c.user_id = auth.uid() and c.coach_id = coach_phrases.coach_id
    )
  );

grant select, insert, update, delete on public.coach_phrases to authenticated;
grant select, insert, update, delete on public.coach_phrases to service_role;

-- ---------------------------------------------------------------------
-- 2) Nivel por alumno: off | soft | normal | intense (por defecto normal).
-- ---------------------------------------------------------------------
alter table public.clients
  add column if not exists coach_card_level text not null default 'normal';

alter table public.clients drop constraint if exists clients_coach_card_level_check;
alter table public.clients
  add constraint clients_coach_card_level_check
    check (coach_card_level in ('off', 'soft', 'normal', 'intense'));

-- ---------------------------------------------------------------------
-- 3) Solo el coach cambia el nivel. La policy "Client can update own stripe
--    fields" deja al alumno actualizar CUALQUIER columna de su propia fila
--    (RLS filtra filas, no columnas), así que sin esto podría cambiarse el
--    nivel desde la API. No se puede resolver con permisos por columna: el
--    coach usa el mismo rol (authenticated). El trigger rechaza el cambio
--    si quien lo hace no es el coach de ese alumno. Con el service role o
--    desde el SQL Editor (sin usuario) se permite.
-- ---------------------------------------------------------------------
create or replace function public.guard_coach_card_level()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.coach_card_level is distinct from old.coach_card_level
     and auth.uid() is not null
     and auth.uid() is distinct from old.coach_id then
    raise exception 'Solo el coach puede cambiar el nivel de las tarjetas del profe.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_coach_card_level on public.clients;
create trigger guard_coach_card_level
  before update of coach_card_level on public.clients
  for each row execute function public.guard_coach_card_level();

-- ---------------------------------------------------------------------
-- 4) Frases iniciales (nivel normal). "Menos reps que el mínimo" queda sin
--    frase a propósito: sin frase no sale tarjeta.
-- ---------------------------------------------------------------------
insert into public.coach_phrases (coach_id, situation, level, text)
select v.coach_id, v.situation, v.level, v.text
from (values
  ('85dc8c1c-7f3d-49cf-a91a-1be4e4e2c550'::uuid, 'first_set_workout',  'normal',
   'Es tu primera serie de hoy, reventá tus límites'),
  ('85dc8c1c-7f3d-49cf-a91a-1be4e4e2c550'::uuid, 'first_set_exercise', 'normal',
   'Primera serie de este ejercicio, hacé todas las que puedas y rompela'),
  ('85dc8c1c-7f3d-49cf-a91a-1be4e4e2c550'::uuid, 'reps_above_max',     'normal',
   'Subileee, ese peso no es nada para vos, no te limites')
) as v(coach_id, situation, level, text)
where not exists (
  select 1 from public.coach_phrases p
  where p.coach_id = v.coach_id and p.situation = v.situation
    and p.level = v.level and p.text = v.text
);

notify pgrst, 'reload schema';

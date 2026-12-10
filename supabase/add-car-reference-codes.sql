-- Car reference codes (AH-0001, AH-0002, ...).
--
-- Run this ONCE in Supabase: Dashboard > SQL Editor > New query > paste all of this > Run.
-- It is safe to run again: nothing is duplicated and existing codes are never changed.
--
-- What it does:
--   1. Adds a `ref` column to the cars table.
--   2. Gives every existing car a code, oldest car first.
--   3. Makes the database create the next code automatically whenever a car is added
--      (on the admin page or anywhere else), so two cars can never get the same code.

-- 1. The counter and the column.
create sequence if not exists public.car_ref_seq;
alter table public.cars add column if not exists ref text;

-- 2. Codes for the cars that already exist, oldest first.
update public.cars c
set ref = n.ref
from (
  select id,
         'AH-' || lpad(n::text, greatest(4, length(n::text)), '0') as ref
  from (
    select id,
           row_number() over (order by created_at, id)
             + coalesce((select max(substring(ref from 4)::int) from public.cars where ref ~ '^AH-[0-9]+$'), 0) as n
    from public.cars
    where ref is null
  ) numbered
) n
where c.id = n.id;

-- Start the counter after the highest code in use.
select setval(
  'public.car_ref_seq',
  coalesce((select max(substring(ref from 4)::int) from public.cars where ref ~ '^AH-[0-9]+$'), 0) + 1,
  false
);

-- 3. New cars get the next code automatically. Past AH-9999 it simply grows (AH-10000).
create or replace function public.next_car_ref() returns text
language sql
as $$
  select 'AH-' || lpad(n::text, greatest(4, length(n::text)), '0')
  from (select nextval('public.car_ref_seq') as n) s
$$;

grant usage, select on sequence public.car_ref_seq to authenticated;
grant execute on function public.next_car_ref() to authenticated;

alter table public.cars alter column ref set default public.next_car_ref();
alter table public.cars alter column ref set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cars_ref_unique') then
    alter table public.cars add constraint cars_ref_unique unique (ref);
  end if;
end $$;

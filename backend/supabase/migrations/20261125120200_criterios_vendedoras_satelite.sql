-- Agrega la columna satelite a los criterios de las vendedoras.

alter table public.criterios_vendedoras
  add column if not exists satelite boolean not null default false;

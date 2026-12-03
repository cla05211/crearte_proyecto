create or replace function public.dia_laboral(p_momento timestamptz)
returns date
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local timestamp := p_momento at time zone 'America/Argentina/Buenos_Aires';
  v_dia   date      := v_local::date;
begin
  if v_local::time >= time '17:00' then
    v_dia := v_dia + 1;
  end if;

  while extract(isodow from v_dia) in (6, 7) loop
    v_dia := v_dia + 1;
  end loop;

  return v_dia;
end;
$$;

create or replace function public.dias_laborales_recientes(p_cantidad integer)
returns setof date
language plpgsql
stable
set search_path = ''
as $$
declare
  v_dia date    := public.dia_laboral(now());
  v_n   integer := 0;
begin
  while v_n < p_cantidad loop
    return next v_dia;
    v_n := v_n + 1;
    v_dia := v_dia - 1;
    while extract(isodow from v_dia) in (6, 7) loop
      v_dia := v_dia - 1;
    end loop;
  end loop;
end;
$$;

revoke execute on function public.dia_laboral(timestamptz) from public, anon, authenticated;
grant execute on function public.dia_laboral(timestamptz) to service_role;
revoke execute on function public.dias_laborales_recientes(integer) from public, anon, authenticated;
grant execute on function public.dias_laborales_recientes(integer) to service_role;

alter table public.consultas
  add column if not exists dia_laboral date;

update public.consultas
  set dia_laboral = public.dia_laboral(created_at)
  where dia_laboral is null;

alter table public.consultas
  alter column dia_laboral set not null;

create or replace function public.consultas_asignar_dia_laboral()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.dia_laboral := public.dia_laboral(coalesce(new.created_at, now()));
  return new;
end;
$$;

revoke execute on function public.consultas_asignar_dia_laboral() from public, anon, authenticated;

drop trigger if exists trg_consultas_dia_laboral on public.consultas;

create trigger trg_consultas_dia_laboral
before insert or update of created_at on public.consultas
for each row
execute function public.consultas_asignar_dia_laboral();

create index if not exists consultas_vendedora_dia_laboral_idx
  on public.consultas (id_vendedora, dia_laboral);

create index if not exists consultas_dia_laboral_idx
  on public.consultas (dia_laboral);

create or replace function public.asignar_consulta(
  p_nombre             text,
  p_colegio            text,
  p_localidad          text,
  p_provincia          text,
  p_modalidad          text,
  p_nivel              text,
  p_cantidad_egresados integer,
  p_promo              integer,
  p_nro_wpp            text,
  p_zona_sur           boolean,
  p_origen             text
)
returns table (id_consulta bigint, id_vendedora bigint)
language plpgsql
set search_path = public
as $$
#variable_conflict use_column
declare
  v_hoy        date    := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_anio       integer := extract(year from v_hoy);
  v_dia        date    := public.dia_laboral(now());
  v_mas_60     boolean := coalesce(p_cantidad_egresados, 0) >= 60;
  v_zona       text;
  v_vendedora  bigint;
  v_id         bigint;
begin
  if p_promo is null or p_promo not in (v_anio, v_anio + 1) then
    raise exception 'PROMO_INVALIDA';
  end if;

  if p_provincia in ('Buenos Aires', 'Ciudad Autónoma de Buenos Aires', 'CABA') then
    v_zona := case when p_zona_sur then 'zs' else 'otros' end;
  else
    v_zona := 'int';
  end if;

  perform 1 from criterios_vendedoras where disponible for update;

  select c.id_vendedora
    into v_vendedora
  from criterios_vendedoras c
  cross join lateral (
    select count(*) as cantidad
    from consultas q
    where q.id_vendedora = c.id_vendedora
      and q.dia_laboral = v_dia
  ) hoy
  where c.disponible
    and c.maximo_consultas > 0
    and hoy.cantidad < c.maximo_consultas
    and (
      (c.id_vendedora = 2 and v_mas_60)
      or (
        c.id_vendedora <> 2
        and (not v_mas_60 or c.puede_mas_60)
        and case when p_promo = v_anio
                 then c.puede_consultas_esta_promo
                 else c.puede_consultas_promo_siguiente end
        and case
              when p_nivel = 'jardin'                          then c.puede_jardin
              when p_nivel = 'primaria'   and v_zona = 'zs'    then c.puede_consultas_zs_prim
              when p_nivel = 'primaria'   and v_zona = 'otros' then c.puede_consultas_otros_prim
              when p_nivel = 'primaria'   and v_zona = 'int'   then c.puede_consultas_int_prim
              when p_nivel = 'secundaria' and v_zona = 'zs'    then c.puede_consultas_zs_sec
              when p_nivel = 'secundaria' and v_zona = 'otros' then c.puede_consultas_otros_sec
              when p_nivel = 'secundaria' and v_zona = 'int'   then c.puede_consultas_int_sec
              else false
            end
      )
    )
  order by
    c.satelite asc,
    hoy.cantidad::numeric / c.maximo_consultas asc,
    random()
  limit 1;

  insert into consultas (
    id_vendedora, origen, nombre, colegio, localidad, provincia, modalidad,
    nivel, cantidad_egresados, promo, nro_wpp, zona_sur
  ) values (
    v_vendedora, p_origen, p_nombre, p_colegio, p_localidad, p_provincia, p_modalidad,
    p_nivel, p_cantidad_egresados, p_promo, p_nro_wpp, coalesce(p_zona_sur, false)
  )
  returning id into v_id;

  return query select v_id, v_vendedora;
end;
$$;

revoke execute on function public.asignar_consulta(text, text, text, text, text, text, integer, integer, text, boolean, text)
  from public, anon, authenticated;
grant execute on function public.asignar_consulta(text, text, text, text, text, text, integer, integer, text, boolean, text)
  to service_role;

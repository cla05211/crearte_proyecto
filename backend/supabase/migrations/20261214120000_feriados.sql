-- Feriados y días no laborables de la empresa.
-- Una fecha en la tabla = ese día no se trabaja. Lo que no está (y no es sábado ni domingo) es hábil.
-- Se cargan desde la pestaña Consultas > Feriados (importando los oficiales o marcando días a mano).
-- Las consultas que entran un feriado quedan sin vendedora y se anotan en el siguiente día hábil.

-- ============================================================
-- 1) Tabla
-- ============================================================
create table if not exists public.feriados (
  fecha date primary key
);

alter table public.feriados enable row level security;
-- Sin políticas: solo el backend (service_role) la lee y la modifica.

-- ============================================================
-- 2) ¿Es día hábil? (no es fin de semana ni está en feriados)
-- ============================================================
create or replace function public.es_dia_habil(p_dia date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select extract(isodow from p_dia) not in (6, 7)
     and not exists (select 1 from public.feriados f where f.fecha = p_dia);
$$;

revoke execute on function public.es_dia_habil(date) from public, anon, authenticated;
grant execute on function public.es_dia_habil(date) to service_role;

-- ============================================================
-- 3) dia_laboral: después de las 17, fines de semana y feriados se corren al siguiente día hábil
-- ============================================================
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

  while not public.es_dia_habil(v_dia) loop
    v_dia := v_dia + 1;
  end loop;

  return v_dia;
end;
$$;

-- ============================================================
-- 4) dias_laborales_recientes: se saltea fines de semana y feriados
-- ============================================================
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
    while not public.es_dia_habil(v_dia) loop
      v_dia := v_dia - 1;
    end loop;
  end loop;
end;
$$;

-- ============================================================
-- 5) asignar_consulta: un feriado cuenta como fuera de horario
-- ============================================================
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
  -- Horario hábil: lunes a viernes de 9 a 17 (hora argentina), sin contar los feriados de la tabla feriados.
  -- Fuera de ese horario la consulta se guarda como excedente (sin vendedora), aunque haya cupo.
  v_local      timestamp := now() at time zone 'America/Argentina/Buenos_Aires';
  v_habil      boolean   := public.es_dia_habil(v_local::date)
                            and v_local::time >= time '09:00'
                            and v_local::time <  time '17:00';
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

  -- Fuera de horario no se elige vendedora: v_vendedora queda null y se guarda como excedente
  if v_habil then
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
  end if;

  insert into consultas (
    id_vendedora, origen, nombre, colegio, localidad, provincia, modalidad,
    nivel, cantidad_egresados, promo, nro_wpp, zona_sur, asignado_automatico
  ) values (
    v_vendedora, p_origen, p_nombre, p_colegio, p_localidad, p_provincia, p_modalidad,
    p_nivel, p_cantidad_egresados, p_promo, p_nro_wpp, coalesce(p_zona_sur, false),
    v_vendedora is not null
  )
  returning id into v_id;

  return query select v_id, v_vendedora;
end;
$$;

revoke execute on function public.asignar_consulta(text, text, text, text, text, text, integer, integer, text, boolean, text)
  from public, anon, authenticated;
grant execute on function public.asignar_consulta(text, text, text, text, text, text, integer, integer, text, boolean, text)
  to service_role;

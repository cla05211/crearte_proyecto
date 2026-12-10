-- Las consultas solo se asignan en horario hábil (lunes a viernes de 9:00 a 17:00, hora argentina).
-- Las que entran fuera de ese horario se guardan como excedente (id_vendedora null) aunque haya cupo.
-- dia_laboral() no cambia: con el corte de las 17 y el fin de semana corrido al lunes, los excedentes
-- fuera de horario quedan en el día laboral en que se van a trabajar.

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
  -- Horario hábil: lunes a viernes de 9 a 17 (hora argentina). Fuera de ese horario la consulta
  -- se guarda como excedente (sin vendedora), aunque haya cupo. Los feriados todavía no se contemplan.
  v_local      timestamp := now() at time zone 'America/Argentina/Buenos_Aires';
  v_habil      boolean   := extract(isodow from v_local) not in (6, 7)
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

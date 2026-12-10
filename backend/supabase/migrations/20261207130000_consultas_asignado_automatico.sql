-- asignado_automatico: true = la asignó el sistema al entrar; false = entró como excedente
-- (sin cupo o fuera del horario hábil). No cambia cuando el supervisor la asigna a mano, así la vendedora
-- puede distinguirlas.

-- ============================================================
-- 1) Columna y backfill (las que hoy no tienen vendedora son excedentes)
-- ============================================================
alter table public.consultas
  add column if not exists asignado_automatico boolean not null default true;

update public.consultas
  set asignado_automatico = (id_vendedora is not null);

-- Para el listado "Por asignar"
create index if not exists consultas_sin_vendedora_idx
  on public.consultas (created_at)
  where id_vendedora is null;

-- ============================================================
-- 2) Asignación automática: marca la columna al guardar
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


-- ============================================================
-- 3) Asignación manual desde "Por asignar" (permiso asignar_consultas)
--    - Toma el mismo bloqueo que la automática, así no se pisan los cupos.
--    - Cuenta para el cupo del día laboral en curso: la consulta pasa a ese día.
--    - Solo asigna si todavía no tiene vendedora (si dos supervisores eligen a la vez, gana el primero).
-- ============================================================
create or replace function public.asignar_consulta_manual(
  p_id_consulta  bigint,
  p_id_vendedora bigint
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_dia       date := public.dia_laboral(now());
  v_maximo    integer;
  v_cantidad  integer;
begin
  perform 1 from criterios_vendedoras where disponible for update;

  select c.maximo_consultas
    into v_maximo
  from criterios_vendedoras c
  where c.id_vendedora = p_id_vendedora
    and c.disponible;

  if v_maximo is null or v_maximo <= 0 then
    raise exception 'VENDEDORA_NO_DISPONIBLE';
  end if;

  select count(*)
    into v_cantidad
  from consultas q
  where q.id_vendedora = p_id_vendedora
    and q.dia_laboral = v_dia;

  if v_cantidad >= v_maximo then
    raise exception 'CUPO_COMPLETO';
  end if;

  update consultas
    set id_vendedora = p_id_vendedora,
        dia_laboral  = v_dia
  where id = p_id_consulta
    and id_vendedora is null;

  if not found then
    raise exception 'YA_ASIGNADA';
  end if;
end;
$$;

revoke execute on function public.asignar_consulta_manual(bigint, bigint) from public, anon, authenticated;
grant execute on function public.asignar_consulta_manual(bigint, bigint) to service_role;

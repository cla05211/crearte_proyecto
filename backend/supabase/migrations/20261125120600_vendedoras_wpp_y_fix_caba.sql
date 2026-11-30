-- 1. Número de WhatsApp de cada vendedora, para el botón del formulario (wa.me/<número>).
--    Se carga con código de país y sin espacios: 5491123456789.
alter table public.criterios_vendedoras
  add column if not exists nro_wpp text;

-- 2. Corrige asignar_consulta: en el sistema CABA se guarda como "Ciudad Autónoma de Buenos Aires"
--    (así aparece en nueva venta), y la versión anterior solo reconocía "CABA", así que
--    las consultas de CABA se tomaban como interior. Es la misma función con ese cambio.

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
  -- Inicio y fin del día de hoy en hora argentina, para contar las consultas de hoy
  v_desde      timestamptz := v_hoy::timestamp at time zone 'America/Argentina/Buenos_Aires';
  v_hasta      timestamptz := (v_hoy + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires';
  v_zona       text;
  v_vendedora  bigint;
  v_id         bigint;
begin
  -- 1. Promo
  if p_promo is null or p_promo not in (v_anio, v_anio + 1) then
    raise exception 'PROMO_INVALIDA';
  end if;

  -- 2. Zona
  if p_provincia in ('Buenos Aires', 'Ciudad Autónoma de Buenos Aires', 'CABA') then
    v_zona := case when p_zona_sur then 'zs' else 'otros' end;
  else
    v_zona := 'int';
  end if;

  -- 3. Bloqueo: la segunda consulta simultánea espera a que termine la primera
  perform 1 from criterios_vendedoras where disponible for update;

  -- 4 y 5. Elegir vendedora
  select c.id_vendedora
    into v_vendedora
  from criterios_vendedoras c
  cross join lateral (
    select count(*) as cantidad
    from consultas q
    where q.id_vendedora = c.id_vendedora
      and q.created_at >= v_desde
      and q.created_at <  v_hasta
  ) hoy
  where c.disponible
    and c.maximo_consultas > 0
    and hoy.cantidad < c.maximo_consultas
    -- promo
    and case when p_promo = v_anio
             then c.puede_consultas_esta_promo
             else c.puede_consultas_promo_siguiente end
    -- nivel y zona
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
  order by
    c.satelite asc,                                    -- fijas (false) primero
    hoy.cantidad::numeric / c.maximo_consultas asc,    -- la menos cargada en proporción
    random()                                           -- empate: al azar
  limit 1;

  -- 6. Guardar la consulta (aunque no haya vendedora: queda con id_vendedora null)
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

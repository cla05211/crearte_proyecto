alter table public.criterios_vendedoras
  add column if not exists puede_mas_60 boolean not null default false;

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
  v_desde      timestamptz := v_hoy::timestamp at time zone 'America/Argentina/Buenos_Aires';
  v_hasta      timestamptz := (v_hoy + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires';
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
      and q.created_at >= v_desde
      and q.created_at <  v_hasta
  ) hoy
  where c.disponible
    and c.maximo_consultas > 0
    and hoy.cantidad < c.maximo_consultas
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

create or replace function public.crear_criterios_vendedora_al_aprobar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.aprobado
     and exists (
       select 1 from public.roles r
       where r.rol = new.rol and r.nombre_rol = 'Ventas'
     )
  then
    insert into public.criterios_vendedoras (
      id_vendedora, maximo_consultas, disponible,
      puede_consultas_zs_prim, puede_consultas_zs_sec,
      puede_consultas_otros_prim, puede_consultas_otros_sec,
      puede_consultas_int_prim, puede_consultas_int_sec,
      puede_jardin,
      puede_consultas_esta_promo, puede_consultas_promo_siguiente,
      satelite, puede_mas_60
    )
    values (
      new.id, 0, true,
      true, true,
      true, true,
      true, true,
      true,
      true, true,
      true, true
    )
    on conflict (id_vendedora) do nothing;
  end if;

  return new;
end;
$$;

revoke execute on function public.crear_criterios_vendedora_al_aprobar() from public, anon, authenticated;

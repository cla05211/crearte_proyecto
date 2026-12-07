-- Estadísticas de consultas de un año, contadas en la base.
-- Devuelve un solo jsonb (no filas) para que el límite de 1000 filas de Supabase no corte nada.
-- Todo viene por mes; los totales anuales y los meses en 0 los arma el back.
-- La localidad se normaliza (minúscula, sin espacios de más, sin tildes) para que
-- "Lomas de Zamora " y "lomas de zamorá" cuenten juntas; la mayúscula la pone el front.

create or replace function public.estadisticas_consultas(p_anio integer)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with base as (
    select
      c.id_vendedora,
      extract(month from c.created_at at time zone 'America/Argentina/Buenos_Aires')::int as mes,
      c.nivel,
      case
        when c.provincia not in ('Buenos Aires', 'Ciudad Autónoma de Buenos Aires', 'CABA') then 'interior'
        when c.zona_sur then 'zona_sur'
        else 'otros'
      end as zona,
      c.provincia,
      translate(lower(trim(c.localidad)), 'áéíóúü', 'aeiouu') as localidad,
      c.promo
    from public.consultas c
    where c.created_at >= make_timestamptz(p_anio,     1, 1, 0, 0, 0, 'America/Argentina/Buenos_Aires')
      and c.created_at <  make_timestamptz(p_anio + 1, 1, 1, 0, 0, 0, 'America/Argentina/Buenos_Aires')
  )
  select jsonb_build_object(
    'por_vendedora', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select b.id_vendedora,
               nullif(trim(concat_ws(' ', u.nombre, u.apellido)), '') as vendedora,
               b.mes,
               count(*)::int as cantidad
        from base b
        left join public.usuarios u on u.id = b.id_vendedora
        group by b.id_vendedora, u.nombre, u.apellido, b.mes
      ) x),
    'por_mes', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select mes, count(*)::int as cantidad
        from base
        group by mes
      ) x),
    'por_nivel', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select nivel, mes, count(*)::int as cantidad
        from base
        group by nivel, mes
      ) x),
    'por_zona', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select zona, nivel, provincia, localidad, mes, count(*)::int as cantidad
        from base
        where nivel <> 'jardin'
        group by zona, nivel, provincia, localidad, mes
      ) x),
    'por_promo', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select promo, mes, count(*)::int as cantidad
        from base
        group by promo, mes
      ) x)
  );
$$;

revoke execute on function public.estadisticas_consultas(integer) from public, anon, authenticated;
grant execute on function public.estadisticas_consultas(integer) to service_role;

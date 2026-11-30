-- Cuando se aprueba un usuario con rol "Ventas", se le crea automáticamente su fila
-- en criterios_vendedoras: todos los permisos en true y maximo_consultas en 0
-- (con 0 no recibe consultas hasta que alguien le cargue el tope real).
-- nro_wpp queda en null para que lo completen después.
-- Si la fila ya existe (ej. se desaprobó y se volvió a aprobar) no se toca.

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
      satelite
    )
    values (
      new.id, 0, true,
      true, true,
      true, true,
      true, true,
      true,
      true, true,
      true
    )
    on conflict (id_vendedora) do nothing;
  end if;

  return new;
end;
$$;

revoke execute on function public.crear_criterios_vendedora_al_aprobar() from public, anon, authenticated;

drop trigger if exists trg_crear_criterios_vendedora on public.usuarios;

-- Se dispara al crear el usuario o cuando cambia aprobado o rol
-- (cubre también a alguien ya aprobado al que le cambian el rol a Vendedora).
create trigger trg_crear_criterios_vendedora
after insert or update of aprobado, rol on public.usuarios
for each row
execute function public.crear_criterios_vendedora_al_aprobar();

-- Backfill: vendedoras que ya estaban aprobadas y todavía no tienen fila.
insert into public.criterios_vendedoras (
  id_vendedora, maximo_consultas, disponible,
  puede_consultas_zs_prim, puede_consultas_zs_sec,
  puede_consultas_otros_prim, puede_consultas_otros_sec,
  puede_consultas_int_prim, puede_consultas_int_sec,
  puede_jardin,
  puede_consultas_esta_promo, puede_consultas_promo_siguiente,
  satelite
)
select u.id, 0, true, true, true, true, true, true, true, true, true, true, true
from public.usuarios u
join public.roles r on r.rol = u.rol
where u.aprobado and r.nombre_rol = 'Ventas'
on conflict (id_vendedora) do nothing;

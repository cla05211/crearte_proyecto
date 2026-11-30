-- Criterios de derivación de consultas: una fila por vendedora.
-- Dice cuántas consultas nuevas puede recibir por día y qué tipo de consultas puede tomar.
-- Zonas: zs = zona sur, otros = otras zonas, int = interior.
-- Niveles: prim = primaria, sec = secundaria. Jardín no se divide por zona.

create table if not exists public.criterios_vendedoras (
  id_vendedora                bigint  primary key
                                      references public.usuarios(id) on delete cascade,
  maximo_consultas            integer not null default 0 check (maximo_consultas >= 0), -- tope de consultas por día
  disponible                  boolean not null default true,  -- false = no recibe consultas (ej. ese día no trabaja)
  puede_consultas_zs_prim     boolean not null default false,
  puede_consultas_zs_sec      boolean not null default false,
  puede_consultas_otros_prim  boolean not null default false,
  puede_consultas_otros_sec   boolean not null default false,
  puede_consultas_int_prim    boolean not null default false,
  puede_consultas_int_sec     boolean not null default false,
  puede_jardin                boolean not null default false,  -- jardín, cualquier zona
  puede_consultas_esta_promo      boolean not null default false,
  puede_consultas_promo_siguiente boolean not null default false  -- "esta promo" = año actual, "siguiente" = año próximo
);

alter table public.criterios_vendedoras enable row level security;

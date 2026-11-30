-- Consultas que entran por el formulario público (Instagram, WhatsApp, TikTok, Facebook).
-- El back las guarda y les asigna una vendedora según criterios_vendedoras.
-- El id sirve también como código de consulta (#482) en el mensaje que el cliente le manda a la vendedora.

create table if not exists public.consultas (
  id                  bigint      generated always as identity primary key,
  id_vendedora        bigint      references public.usuarios(id) on delete set null, -- null = ninguna disponible
  origen              text        check (origen in ('whatsapp', 'instagram', 'facebook', 'tiktok', 'otro')),
  created_at          timestamptz not null default now(),
  nombre              text        not null,
  colegio             text        not null,
  localidad           text        not null,
  provincia           text        not null,
  modalidad           text,
  nivel               text        not null check (nivel in ('jardin', 'primaria', 'secundaria')),
  cantidad_egresados  integer     check (cantidad_egresados > 0),
  promo               integer     check (promo between 2000 and 2100), -- año de egreso
  nro_wpp             text        not null, -- guardado normalizado (549...)
  zona_sur            boolean     not null default false
);

-- Para contar las consultas del día de cada vendedora y para "Mis consultas"
create index if not exists consultas_vendedora_fecha_idx
  on public.consultas (id_vendedora, created_at desc);

-- Para buscar por número en la página de Consultas
create index if not exists consultas_nro_wpp_idx
  on public.consultas (nro_wpp);

-- Sin políticas: solo el back (service_role) lee y escribe.
alter table public.consultas enable row level security;

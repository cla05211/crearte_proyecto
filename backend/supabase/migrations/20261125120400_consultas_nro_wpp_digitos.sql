-- El número del cliente se guarda tal cual lo escribe ("011 15-2345-6789", "+54 9 11...").
-- Esta columna guarda solo los dígitos, calculada sola por Postgres, para poder buscar
-- por número sin importar espacios, guiones o el formato que haya usado.

alter table public.consultas
  add column if not exists nro_wpp_digitos text
  generated always as (regexp_replace(nro_wpp, '\D', '', 'g')) stored;

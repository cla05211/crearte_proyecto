create or replace function public.saldo_caja(p_hasta date default null)
returns numeric
language sql
stable
set search_path = public
as $$
  select
    public.sumar_pagos(array['Efectivo'], null, null, p_hasta, true)
    + coalesce((
        select sum(case when mc.tipo = 'ingreso' then mc.monto
                        when mc.tipo = 'egreso'  then -mc.monto
                        else 0 end)
        from public.movimientos_caja mc
        where mc.categoria is distinct from 'Envíos Transferencia'
          and (p_hasta is null or mc.fecha < p_hasta)
      ), 0);
$$;

revoke execute on function public.saldo_caja(date) from public, anon, authenticated;
grant execute on function public.saldo_caja(date) to service_role;

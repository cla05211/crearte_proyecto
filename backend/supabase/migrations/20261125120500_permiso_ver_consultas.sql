-- Permiso de la página de Consultas (después hay que asignárselo al rol que corresponda en roles_permisos)
insert into public.permisos (nombre, descripcion)
select 'ver_consultas', 'Ver y buscar las consultas que entran por el formulario'
where not exists (select 1 from public.permisos where nombre = 'ver_consultas');

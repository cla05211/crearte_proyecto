-- Página web: nuevas secciones con fotos editables desde el sistema.
--   experiencia -> collages que van pasando de fondo detrás del mapa (Experiencia Crearte).
--                  Cada collage lo arma el navegador y se guarda en dos versiones:
--                  {uuid}.webp horizontal (compu) y {uuid}.chica.webp vertical (celular).
--   sobre       -> fotos de la página Sobre Crearte (cada una en un lugar fijo, según el orden).
alter table public.web_imagenes drop constraint if exists web_imagenes_tipo_check;

alter table public.web_imagenes
  add constraint web_imagenes_tipo_check check (tipo in ('disenio', 'home', 'presupuesto', 'experiencia', 'sobre'));

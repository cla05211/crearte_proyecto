// Tipos de imagen de la web. 'disenio' son las fotos de cada diseño del catálogo;
// el resto son secciones de la página (se editan en Página web > Imágenes).
export type TipoImagenWeb = 'disenio' | 'home' | 'presupuesto' | 'experiencia' | 'sobre';

export class PedirUrlSubidaWebDTO
{
    tipo!: TipoImagenWeb;
}

export class UrlSubidaWebResponseDTO
{
    ruta!: string;              // ruta de la versión grande (la que se guarda en la base)
    signedUrl!: string;         // URL firmada para subir la grande
    signedUrlChica!: string;    // URL firmada para subir la chica ({ruta}.chica.webp)
}

export class CrearDisenioWebDTO
{
    nombre!: string;
    // Rutas de las fotos ya subidas, en orden (la primera es la principal)
    rutas!: string[];
}

export class RenombrarDisenioWebDTO
{
    nombre!: string;
}

export class AgregarImagenesWebDTO
{
    rutas!: string[];
}

export class ReemplazarImagenWebDTO
{
    ruta!: string;
}

// Ids en el orden nuevo (diseños del carrusel o fotos de un diseño / sección)
export class OrdenarWebDTO
{
    ids!: number[];
}

export class ImagenWebDTO
{
    id!: number;
    orden!: number;
    url!: string;           // versión grande
    urlChica!: string;      // versión chica
}

export class DisenioWebDTO
{
    id!: number;
    nombre!: string;
    orden!: number;
    imagenes!: ImagenWebDTO[];
}

export class SeccionWebDTO
{
    tipo!: TipoImagenWeb;
    nombre!: string;
    descripcion!: string;
    minimo!: number;
    maximo!: number;
    // true: cada imagen es un collage que arma el sistema (grande = horizontal, chica = vertical)
    collage?: boolean;
    // Nombre del lugar de cada foto en la página, en orden (ej: Portada, Telas...)
    etiquetas?: string[];
    imagenes!: ImagenWebDTO[];
}

// Lo que consume la página web al hacer el build (endpoint público)
export class ContenidoPublicoWebDTO
{
    disenios!: { nombre: string; fotos: { grande: string; chica: string }[] }[];
    secciones!: Record<string, { grande: string; chica: string }[]>;
}

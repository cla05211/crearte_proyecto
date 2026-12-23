import { BadGatewayException, BadRequestException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../supabase/supabase.service';
import { StorageService } from '../storage/storage.service';
import {
    AgregarImagenesWebDTO,
    ContenidoPublicoWebDTO,
    CrearDisenioWebDTO,
    DisenioWebDTO,
    ImagenWebDTO,
    OrdenarWebDTO,
    PedirUrlSubidaWebDTO,
    ReemplazarImagenWebDTO,
    RenombrarDisenioWebDTO,
    SeccionWebDTO,
    TipoImagenWeb,
    UrlSubidaWebResponseDTO,
} from './dto/web-contenido.dto';

// Contenido de la página web pública (proyecto pagina_web).
// Las fotos las achica y pasa a WebP el navegador (Página web del sistema) y las sube directo al bucket "web"
// con URLs firmadas, igual que el resto de los archivos (ver common/archivos-subida.ts).
// Cada foto se guarda en dos tamaños: {carpeta}/{uuid}.webp (grande) y {carpeta}/{uuid}.chica.webp (chica).
// En la base solo va la ruta de la grande.

const TIPO_DISENIO: TipoImagenWeb = 'disenio';

// Secciones de la web que tienen fotos editables. Para agregar otra: sumarla acá, en el CHECK de la tabla
// web_imagenes y en la web (scripts/traer-contenido.mjs).
const SECCIONES: Omit<SeccionWebDTO, 'imagenes'>[] = [
    { tipo: 'home', nombre: 'Inicio', descripcion: 'Fotos de fondo que van rotando en la portada.', minimo: 1, maximo: 10 },
    { tipo: 'presupuesto', nombre: 'Pedí presupuesto', descripcion: 'Foto que acompaña al formulario.', minimo: 1, maximo: 1 },
    {
        tipo: 'experiencia',
        nombre: 'Experiencia Crearte',
        descripcion: 'Collages que van pasando de fondo detrás del mapa. Cada uno se arma con 3 a 5 fotos.',
        minimo: 1,
        maximo: 8,
        collage: true,
    },
    {
        tipo: 'sobre',
        nombre: 'Sobre Crearte',
        descripcion: '',
        minimo: 1,
        maximo: 5,
        etiquetas: [],
    },
];

// Carpeta del bucket para cada tipo
const CARPETAS: Record<TipoImagenWeb, string> = {
    disenio: 'disenios',
    home: 'home',
    presupuesto: 'presupuesto',
    experiencia: 'experiencia',
    sobre: 'sobre',
};

const LARGO_MAXIMO_NOMBRE = 60;
const MAXIMO_FOTOS_DISENIO = 20;
const MAX_BYTES_FOTO = 5 * 1024 * 1024;

type FilaImagen = { id: number; orden: number; archivo_url: string };

@Injectable()
export class WebContenidoService
{
    constructor(
        private sb: SupabaseService,
        private storageService: StorageService,
    ) {}

    //--- Subida de fotos ---

    async crearUrlSubida(dto: PedirUrlSubidaWebDTO): Promise<UrlSubidaWebResponseDTO>
    {
        const carpeta = CARPETAS[dto.tipo];

        if (!carpeta)
        {
            throw new BadRequestException('Tipo de imagen no válido.');
        }

        const ruta = `${carpeta}/${randomUUID()}.webp`;

        const [signedUrl, signedUrlChica] = await Promise.all([
            this.storageService.crearUrlSubidaWeb(ruta),
            this.storageService.crearUrlSubidaWeb(this.rutaChica(ruta)),
        ]);

        return { ruta, signedUrl, signedUrlChica };
    }

    //--- Diseños ---

    async listarDisenios(): Promise<DisenioWebDTO[]>
    {
        const { data, error } = await this.sb.supabase
            .from('web_disenios')
            .select('id, nombre, orden, web_imagenes(id, orden, archivo_url)')
            .order('orden')
            .order('id');

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return (data ?? []).map(d => ({
            id: d.id,
            nombre: d.nombre,
            orden: d.orden,
            imagenes: this.mapearImagenes(d.web_imagenes ?? []),
        }));
    }

    async crearDisenio(dto: CrearDisenioWebDTO)
    {
        const nombre = this.validarNombre(dto.nombre);
        const rutas = await this.validarRutasSubidas(dto.rutas, TIPO_DISENIO);

        if (rutas.length > MAXIMO_FOTOS_DISENIO)
        {
            throw new BadRequestException(`Un diseño puede tener hasta ${MAXIMO_FOTOS_DISENIO} fotos.`);
        }

        // Va al final del carrusel
        const { data: ultimo, error: errorOrden } = await this.sb.supabase
            .from('web_disenios')
            .select('orden')
            .order('orden', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (errorOrden)
        {
            throw new InternalServerErrorException(errorOrden.message);
        }

        const { data: disenio, error } = await this.sb.supabase
            .from('web_disenios')
            .insert({ nombre, orden: (ultimo?.orden ?? 0) + 1 })
            .select('id')
            .single();

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        try
        {
            await this.insertarImagenes(rutas, TIPO_DISENIO, disenio.id, 1);
        }
        catch (e)
        {
            // Sin fotos el diseño no puede quedar creado
            await this.eliminarDisenio(disenio.id);
            throw e;
        }

        return { idDisenio: disenio.id };
    }

    async renombrarDisenio(idDisenio: number, dto: RenombrarDisenioWebDTO)
    {
        const nombre = this.validarNombre(dto.nombre);

        const { data, error } = await this.sb.supabase
            .from('web_disenios')
            .update({ nombre })
            .eq('id', idDisenio)
            .select('id');

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        if (!data?.length)
        {
            throw new NotFoundException('El diseño no existe.');
        }

        return { idDisenio };
    }

    // Borra el diseño (sus fotos en la base se van con el ON DELETE CASCADE) y después los archivos de Storage
    async eliminarDisenio(idDisenio: number)
    {
        const imagenes = await this.obtenerImagenesDisenio(idDisenio);

        const { error } = await this.sb.supabase
            .from('web_disenios')
            .delete()
            .eq('id', idDisenio);

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        await this.storageService.eliminarArchivosWeb(imagenes.flatMap(i => this.rutasArchivo(i.archivo_url)));

        return { idDisenio };
    }

    async ordenarDisenios(dto: OrdenarWebDTO)
    {
        const ids = this.validarIds(dto.ids);

        const resultados = await Promise.all(ids.map((id, indice) =>
            this.sb.supabase.from('web_disenios').update({ orden: indice + 1 }).eq('id', id)
        ));

        const conError = resultados.find(r => r.error);

        if (conError?.error)
        {
            throw new BadRequestException(conError.error.message);
        }

        return { ok: true };
    }

    async agregarImagenesDisenio(idDisenio: number, dto: AgregarImagenesWebDTO)
    {
        const actuales = await this.obtenerImagenesDisenio(idDisenio);
        const rutas = await this.validarRutasSubidas(dto.rutas, TIPO_DISENIO);

        if (actuales.length + rutas.length > MAXIMO_FOTOS_DISENIO)
        {
            throw new BadRequestException(`Un diseño puede tener hasta ${MAXIMO_FOTOS_DISENIO} fotos.`);
        }

        await this.insertarImagenes(rutas, TIPO_DISENIO, idDisenio, this.siguienteOrden(actuales));

        return { idDisenio };
    }

    //--- Secciones (fotos de Inicio, Pedí presupuesto, ...) ---

    async listarSecciones(): Promise<SeccionWebDTO[]>
    {
        const { data, error } = await this.sb.supabase
            .from('web_imagenes')
            .select('id, orden, archivo_url, tipo')
            .neq('tipo', TIPO_DISENIO);

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return SECCIONES.map(seccion => ({
            ...seccion,
            imagenes: this.mapearImagenes((data ?? []).filter(i => i.tipo === seccion.tipo)),
        }));
    }

    async agregarImagenesSeccion(tipo: string, dto: AgregarImagenesWebDTO)
    {
        const seccion = this.obtenerSeccion(tipo);
        const actuales = await this.obtenerImagenesSeccion(seccion.tipo);
        const rutas = await this.validarRutasSubidas(dto.rutas, seccion.tipo);

        if (actuales.length + rutas.length > seccion.maximo)
        {
            throw new BadRequestException(seccion.maximo === 1
                ? `${seccion.nombre} lleva una sola foto: reemplazá la que está.`
                : `${seccion.nombre} puede tener hasta ${seccion.maximo} fotos.`);
        }

        await this.insertarImagenes(rutas, seccion.tipo, null, this.siguienteOrden(actuales));

        return { tipo: seccion.tipo };
    }

    //--- Fotos (sirven para diseños y secciones) ---

    // Cambia el archivo de una foto por otro recién subido y borra el anterior
    async reemplazarImagen(idImagen: number, dto: ReemplazarImagenWebDTO)
    {
        const imagen = await this.obtenerImagen(idImagen);
        const [ruta] = await this.validarRutasSubidas([dto.ruta], imagen.tipo as TipoImagenWeb);

        const { error } = await this.sb.supabase
            .from('web_imagenes')
            .update({ archivo_url: ruta })
            .eq('id', idImagen);

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        await this.storageService.eliminarArchivosWeb(this.rutasArchivo(imagen.archivo_url));

        return { idImagen };
    }

    async eliminarImagen(idImagen: number)
    {
        const imagen = await this.obtenerImagen(idImagen);
        const hermanas = imagen.id_disenio
            ? await this.obtenerImagenesDisenio(imagen.id_disenio)
            : await this.obtenerImagenesSeccion(imagen.tipo as TipoImagenWeb);
        const minimo = imagen.id_disenio ? 1 : this.obtenerSeccion(imagen.tipo).minimo;

        // Diseños y secciones nunca quedan con menos fotos que su mínimo
        if (hermanas.length <= minimo)
        {
            throw new BadRequestException(imagen.id_disenio
                ? 'El diseño tiene que tener al menos una foto. Si querés sacarlo, eliminá el diseño.'
                : `La sección tiene que tener al menos ${minimo} ${minimo === 1 ? 'foto' : 'fotos'}. Podés reemplazarla.`);
        }

        const { error } = await this.sb.supabase
            .from('web_imagenes')
            .delete()
            .eq('id', idImagen);

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        await this.storageService.eliminarArchivosWeb(this.rutasArchivo(imagen.archivo_url));

        return { idImagen };
    }

    // Recibe las fotos de un mismo diseño o sección en el orden nuevo
    async ordenarImagenes(dto: OrdenarWebDTO)
    {
        const ids = this.validarIds(dto.ids);

        const { data, error } = await this.sb.supabase
            .from('web_imagenes')
            .select('id, tipo, id_disenio')
            .in('id', ids);

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        const grupos = new Set((data ?? []).map(i => `${i.tipo}-${i.id_disenio ?? ''}`));

        if ((data ?? []).length !== ids.length || grupos.size !== 1)
        {
            throw new BadRequestException('Las fotos tienen que ser todas del mismo diseño o sección.');
        }

        const resultados = await Promise.all(ids.map((id, indice) =>
            this.sb.supabase.from('web_imagenes').update({ orden: indice + 1 }).eq('id', id)
        ));

        const conError = resultados.find(r => r.error);

        if (conError?.error)
        {
            throw new BadRequestException(conError.error.message);
        }

        return { ok: true };
    }

    //--- Página web ---

    // Lo que descarga la web al hacer el build (endpoint sin login). Solo diseños con al menos una foto.
    async contenidoPublico(): Promise<ContenidoPublicoWebDTO>
    {
        const [disenios, secciones] = await Promise.all([this.listarDisenios(), this.listarSecciones()]);

        return {
            disenios: disenios
                .filter(d => d.imagenes.length > 0)
                .map(d => ({ nombre: d.nombre, fotos: d.imagenes.map(i => ({ grande: i.url, chica: i.urlChica })) })),
            secciones: Object.fromEntries(secciones.map(s => [s.tipo, s.imagenes.map(i => ({ grande: i.url, chica: i.urlChica }))])),
        };
    }

    // Llama al Deploy Hook de Vercel del proyecto de la web: vuelve a hacer el build con el contenido actual
    async publicar()
    {
        const urlHook = process.env.VERCEL_DEPLOY_HOOK_WEB;

        if (!urlHook)
        {
            throw new InternalServerErrorException('Falta configurar VERCEL_DEPLOY_HOOK_WEB en el back.');
        }

        try
        {
            const respuesta = await fetch(urlHook, { method: 'POST' });

            if (!respuesta.ok)
            {
                throw new Error(`Vercel respondió ${respuesta.status}`);
            }
        }
        catch (e)
        {
            console.error('No se pudo publicar la web:', e);
            throw new BadGatewayException('No se pudo avisar a Vercel. Probá de nuevo en un rato.');
        }

        return { ok: true };
    }

    //--- Auxiliares ---

    private async obtenerImagen(idImagen: number)
    {
        const { data, error } = await this.sb.supabase
            .from('web_imagenes')
            .select('id, tipo, id_disenio, archivo_url, orden')
            .eq('id', idImagen)
            .maybeSingle();

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        if (!data)
        {
            throw new NotFoundException('La foto no existe.');
        }

        return data;
    }

    private async obtenerImagenesDisenio(idDisenio: number): Promise<FilaImagen[]>
    {
        const { data, error } = await this.sb.supabase
            .from('web_disenios')
            .select('id, web_imagenes(id, orden, archivo_url)')
            .eq('id', idDisenio)
            .maybeSingle();

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        if (!data)
        {
            throw new NotFoundException('El diseño no existe.');
        }

        return data.web_imagenes ?? [];
    }

    private async obtenerImagenesSeccion(tipo: TipoImagenWeb): Promise<FilaImagen[]>
    {
        const { data, error } = await this.sb.supabase
            .from('web_imagenes')
            .select('id, orden, archivo_url')
            .eq('tipo', tipo);

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data ?? [];
    }

    private async insertarImagenes(rutas: string[], tipo: TipoImagenWeb, idDisenio: number | null, ordenInicial: number)
    {
        const { error } = await this.sb.supabase
            .from('web_imagenes')
            .insert(rutas.map((ruta, indice) => ({
                tipo,
                id_disenio: idDisenio,
                archivo_url: ruta,
                orden: ordenInicial + indice,
            })));

        if (error)
        {
            throw new BadRequestException(error.message);
        }
    }

    // Las rutas llegan del front: tienen que ser de la carpeta del tipo y estar subidas (grande y chica) como WebP
    private async validarRutasSubidas(rutas: string[] | undefined, tipo: TipoImagenWeb): Promise<string[]>
    {
        if (!Array.isArray(rutas) || !rutas.length)
        {
            throw new BadRequestException('Tenés que subir al menos una foto.');
        }

        const carpeta = CARPETAS[tipo];
        const formato = new RegExp(`^${carpeta}/[0-9a-f-]{36}\\.webp$`);

        for (const ruta of rutas)
        {
            if (typeof ruta !== 'string' || !formato.test(ruta))
            {
                throw new BadRequestException('La ruta de la foto no es válida.');
            }
        }

        await Promise.all(rutas.map(async ruta =>
        {
            const uuid = ruta.slice(carpeta.length + 1, -'.webp'.length);
            const archivos = await this.storageService.buscarArchivosWeb(carpeta, uuid);
            const nombres = [`${uuid}.webp`, `${uuid}.chica.webp`];

            for (const nombre of nombres)
            {
                const archivo = archivos.find(a => a.name === nombre);

                if (!archivo)
                {
                    throw new BadRequestException('Una de las fotos no se encuentra en Storage. Intentá subirla de nuevo.');
                }

                if (archivo.tipo !== 'image/webp' || archivo.tamanio > MAX_BYTES_FOTO)
                {
                    await this.storageService.eliminarArchivosWeb(nombres.map(n => `${carpeta}/${n}`));
                    throw new BadRequestException({ code: 'TIPO_ARCHIVO_INVALIDO', message: 'La foto no es válida.' });
                }
            }
        }));

        return [...new Set(rutas)];
    }

    private validarNombre(nombre: string | undefined): string
    {
        const limpio = (nombre ?? '').trim().replace(/\s+/g, ' ');

        if (!limpio)
        {
            throw new BadRequestException('El diseño tiene que tener nombre.');
        }

        if (limpio.length > LARGO_MAXIMO_NOMBRE)
        {
            throw new BadRequestException(`El nombre puede tener hasta ${LARGO_MAXIMO_NOMBRE} caracteres.`);
        }

        return limpio;
    }

    private validarIds(ids: number[] | undefined): number[]
    {
        if (!Array.isArray(ids) || !ids.length || ids.some(id => !Number.isInteger(id)) || new Set(ids).size !== ids.length)
        {
            throw new BadRequestException('El orden enviado no es válido.');
        }

        return ids;
    }

    private obtenerSeccion(tipo: string)
    {
        const seccion = SECCIONES.find(s => s.tipo === tipo);

        if (!seccion)
        {
            throw new NotFoundException('La sección no existe.');
        }

        return seccion;
    }

    private siguienteOrden(imagenes: FilaImagen[]): number
    {
        return Math.max(0, ...imagenes.map(i => i.orden)) + 1;
    }

    private mapearImagenes(imagenes: FilaImagen[]): ImagenWebDTO[]
    {
        return [...imagenes]
            .sort((a, b) => a.orden - b.orden || a.id - b.id)
            .map(i => ({
                id: i.id,
                orden: i.orden,
                url: this.storageService.urlPublicaWeb(i.archivo_url),
                urlChica: this.storageService.urlPublicaWeb(this.rutaChica(i.archivo_url)),
            }));
    }

    // La chica vive al lado de la grande: home/abc.webp -> home/abc.chica.webp
    private rutaChica(ruta: string): string
    {
        return ruta.replace(/\.webp$/, '.chica.webp');
    }

    private rutasArchivo(ruta: string): string[]
    {
        return [ruta, this.rutaChica(ruta)];
    }
}

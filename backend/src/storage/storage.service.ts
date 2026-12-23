import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { SubirArchivoStorage } from './dto/SubirArchivoStorage.dto';
import { ArchivoSubidoDTO } from './dto/ArchivoSubidoDTO';
import { randomUUID } from 'crypto';
import { ReglasArchivo } from '../common/archivos-subida';

// Tiene que coincidir con el nombre del bucket creado en Supabase
const BUCKET_DISENIOS = 'disenios';
// Archivos internos de Talles y diseño (capturas / PDFs de resguardo). Bucket privado.
const BUCKET_EXTRAS = 'extras';
// Fotos de la página web pública (catálogo de diseños y secciones). Bucket PÚBLICO: el build de la web las descarga sin firmar.
const BUCKET_WEB = 'web';

@Injectable()
export class StorageService {
  constructor(private supabaseService: SupabaseService) {}

    async guardarImagen(dto: SubirArchivoStorage, archivo: ArchivoSubidoDTO):Promise<string>
    {
        if (!archivo) throw new BadRequestException('No se recibió ningún archivo.');

        const ruta = `${dto.carpetaGuardado}/${dto.nombreArchivo}`;

        const {data,error} = await this.supabaseService.supabase.storage
        .from("imagenes")
        .upload(ruta, archivo.buffer, { contentType: archivo.mimetype })

        if (error)
        {
            console.error("Error al subir la imagen a Supabase:", error.message);
            throw new Error(error.message);
        }

        return ruta;
    }

    async descargarArchivo(ruta: string): Promise<Buffer>
    {
        const { data, error } = await this.supabaseService.supabase.storage
        .from('imagenes')
        .download(ruta);

        if (error)
        {
            throw new Error(error.message);
        }

        return Buffer.from(await data.arrayBuffer());
    }

    // Si se pasa nombreDescarga, el navegador baja el archivo con ese nombre en vez de abrirlo
    async obtenerUrlArchivo(ruta: string, nombreDescarga?: string): Promise<string> 
    {
        const { data, error } = await this.supabaseService.supabase.storage
        .from('imagenes')
        .createSignedUrl(ruta, 3600, nombreDescarga ? { download: nombreDescarga } : undefined);

        if (error) 
        {
            throw new Error(error.message);
        }

        return data.signedUrl;
    }

    // URL firmada para que el navegador suba un archivo directo al bucket "imagenes" (sin pasar por Nest)
    // upsert: para las miniaturas, que se pueden volver a generar y pisan la anterior
    async crearUrlSubidaImagen(ruta: string, upsert = false): Promise<string>
    {
        const { data, error } = await this.supabaseService.supabase.storage
            .from('imagenes')
            .createSignedUploadUrl(ruta, { upsert });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data.signedUrl;
    }

    // Firma varias rutas de una. Las que no existen (ej: imagen sin miniatura todavía) quedan en null
    async crearUrlsVerImagenes(rutas: string[]): Promise<Map<string, string | null>>
    {
        if (!rutas.length) return new Map();

        const { data, error } = await this.supabaseService.supabase.storage
            .from('imagenes')
            .createSignedUrls(rutas, 3600);

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return new Map(data.map(d => [d.path ?? '', d.error ? null : d.signedUrl]));
    }

    // Después de una subida directa: revisa en Storage que el archivo exista y que su tipo y tamaño sean válidos.
    // Si no lo son, lo borra para que no quede un archivo inválido guardado.
    async validarImagenSubida(ruta: string, reglas: ReglasArchivo): Promise<void>
    {
        const separador = ruta.lastIndexOf('/');
        const carpeta = separador >= 0 ? ruta.slice(0, separador) : '';
        const nombre = ruta.slice(separador + 1);

        const { data, error } = await this.supabaseService.supabase.storage
            .from('imagenes')
            .list(carpeta, { search: nombre });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        const archivo = data.find(a => a.name === nombre);

        if (!archivo)
        {
            throw new BadRequestException('El archivo no se encuentra en Storage. Intentá subirlo de nuevo.');
        }

        const tamanio = Number(archivo.metadata?.size ?? 0);
        const tipo = String(archivo.metadata?.mimetype ?? '').toLowerCase();

        if (tamanio > reglas.maxBytes)
        {
            await this.eliminarImagen(ruta);
            throw new BadRequestException({ code: 'ARCHIVO_DEMASIADO_GRANDE', message: 'El archivo supera el tamaño permitido.' });
        }

        if (!reglas.tipos.test(tipo) || tipo === 'image/svg+xml')
        {
            await this.eliminarImagen(ruta);
            throw new BadRequestException({ code: 'TIPO_ARCHIVO_INVALIDO', message: 'Tipo de archivo no permitido.' });
        }
    }

    async eliminarImagen(ruta: string)
    {
        const { error } = await this.supabaseService.supabase.storage
            .from('imagenes')
            .remove([ruta]);

        if (error)
        {
            console.error('No se pudo borrar la imagen anterior:', error.message);
        }
    }

    async crearUrlSubidaDiseno(idGrupo: number): Promise<{ ruta: string; signedUrl: string }>
    {
        const ruta = `${idGrupo}/${randomUUID()}.pdf`;

        const { data, error } = await this.supabaseService.supabase.storage
            .from(BUCKET_DISENIOS)
            .createSignedUploadUrl(ruta);

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return { ruta, signedUrl: data.signedUrl };
    }

    async eliminarDiseno(ruta: string)
    {
        const { error } = await this.supabaseService.supabase.storage
            .from(BUCKET_DISENIOS)
            .remove([ruta]);

        if (error)
        {
            console.error('No se pudo borrar el diseño anterior:', error.message);
        }
    }

    async existeDiseno(ruta: string): Promise<boolean>
    {
        const [carpeta, nombre] = ruta.split('/');

        const { data, error } = await this.supabaseService.supabase.storage
            .from(BUCKET_DISENIOS)
            .list(carpeta, { search: nombre });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data.some(archivo => archivo.name === nombre);
    }

    async crearUrlDescargaDiseno(ruta: string, nombreArchivo: string): Promise<string>
    {
        const { data, error } = await this.supabaseService.supabase.storage
            .from(BUCKET_DISENIOS)
            .createSignedUrl(ruta, 60, { download: nombreArchivo });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data.signedUrl;
    }

    //--- Preview de bocetos ---

    // Las imágenes viven al lado del PDF con el mismo nombre: 12/abc.pdf -> 12/abc.preview.jpg y 12/abc.grande.jpg
    // Así no hace falta guardarlas en la base y, si se reemplaza el boceto, acompañan al PDF nuevo.
    rutaPreviewDiseno(rutaPdf: string): string
    {
        return rutaPdf.replace(/\.pdf$/i, '') + '.preview.jpg';
    }

    rutaGrandeDiseno(rutaPdf: string): string
    {
        return rutaPdf.replace(/\.pdf$/i, '') + '.grande.jpg';
    }

    // upsert: si se vuelve a generar la preview del mismo PDF, pisa la anterior
    async crearUrlSubidaPreviewDiseno(ruta: string): Promise<string>
    {
        const { data, error } = await this.supabaseService.supabase.storage
            .from(BUCKET_DISENIOS)
            .createSignedUploadUrl(ruta, { upsert: true });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data.signedUrl;
    }

    // Sin "download": el navegador la muestra en un <img> en vez de bajarla
    async crearUrlVerDiseno(ruta: string): Promise<string>
    {
        const { data, error } = await this.supabaseService.supabase.storage
            .from(BUCKET_DISENIOS)
            .createSignedUrl(ruta, 3600);

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data.signedUrl;
    }

    //--- Extras ---

    async crearUrlSubidaExtra(ruta: string): Promise<string>
    {
        const { data, error } = await this.supabaseService.supabase.storage
            .from(BUCKET_EXTRAS)
            .createSignedUploadUrl(ruta);

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data.signedUrl;
    }

    async existeExtra(ruta: string): Promise<boolean>
    {
        const [carpeta, nombre] = ruta.split('/');

        const { data, error } = await this.supabaseService.supabase.storage
            .from(BUCKET_EXTRAS)
            .list(carpeta, { search: nombre });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data.some(archivo => archivo.name === nombre);
    }

    async crearUrlDescargaExtra(ruta: string, nombreArchivo: string): Promise<string>
    {
        const { data, error } = await this.supabaseService.supabase.storage
            .from(BUCKET_EXTRAS)
            .createSignedUrl(ruta, 60, { download: nombreArchivo });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data.signedUrl;
    }

    async eliminarExtra(ruta: string)
    {
        const { error } = await this.supabaseService.supabase.storage
            .from(BUCKET_EXTRAS)
            .remove([ruta]);

        if (error)
        {
            console.error('No se pudo borrar el extra:', error.message);
        }
    }

    //--- Página web ---

    // upsert: si el navegador reintenta la subida de la misma foto, pisa la anterior
    async crearUrlSubidaWeb(ruta: string): Promise<string>
    {
        const { data, error } = await this.supabaseService.supabase.storage
            .from(BUCKET_WEB)
            .createSignedUploadUrl(ruta, { upsert: true });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data.signedUrl;
    }

    // Devuelve los archivos de la carpeta que empiezan con el nombre buscado (ej: el uuid trae la grande y la chica)
    async buscarArchivosWeb(carpeta: string, nombre: string): Promise<{ name: string; tipo: string; tamanio: number }[]>
    {
        const { data, error } = await this.supabaseService.supabase.storage
            .from(BUCKET_WEB)
            .list(carpeta, { search: nombre });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data.map(a => ({
            name: a.name,
            tipo: String(a.metadata?.mimetype ?? '').toLowerCase(),
            tamanio: Number(a.metadata?.size ?? 0),
        }));
    }

    // Como el bucket es público, la URL no vence
    urlPublicaWeb(ruta: string): string
    {
        return this.supabaseService.supabase.storage
            .from(BUCKET_WEB)
            .getPublicUrl(ruta).data.publicUrl;
    }

    async eliminarArchivosWeb(rutas: string[])
    {
        if (!rutas.length) return;

        const { error } = await this.supabaseService.supabase.storage
            .from(BUCKET_WEB)
            .remove(rutas);

        if (error)
        {
            console.error('No se pudieron borrar las fotos de la web:', error.message);
        }
    }
}

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { StorageService } from '../storage/storage.service';
import { rutaMiniaturaRecurso, TIPO_RECURSO_ADICIONAL } from '../common/archivos-subida';

// Fotos a las que se les genera miniatura. Tienen que coincidir con las del front (recursos-adicionales.ts)
const EXTENSIONES_IMAGEN = ['jpg', 'jpeg', 'png', 'webp'];

// Recursos adicionales que se suben en Ventas (fotos y PDF). Se ven en la pestaña Presupuesto del cliente.
@Injectable()
export class RecursosAdicionalesService
{
    constructor(private sb: SupabaseService, private storageService: StorageService){}

    async listar(idGrupo: number)
    {
        const { data, error } = await this.sb.supabase
            .from('documentos')
            .select('id, archivo_url, created_at')
            .eq('id_grupo', idGrupo)
            .eq('tipo', TIPO_RECURSO_ADICIONAL)
            .order('created_at', { ascending: true });

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        // archivo_url puede venir null en la base: esas filas no tienen nada que mostrar
        const recursos = data.filter((d): d is typeof d & { archivo_url: string } => !!d.archivo_url);

        const rutasMiniaturas = recursos
            .filter(d => this.esImagen(d.archivo_url))
            .map(d => rutaMiniaturaRecurso(d.archivo_url));

        // Un solo pedido a Storage para todas las miniaturas (las que no existen vuelven en null)
        const miniaturas = await this.storageService.crearUrlsVerImagenes(rutasMiniaturas);

        return recursos.map(d => ({
            id: d.id,
            nombre: this.nombreOriginal(d.archivo_url),
            extension: this.extension(d.archivo_url),
            esImagen: this.esImagen(d.archivo_url),
            urlMiniatura: miniaturas.get(rutaMiniaturaRecurso(d.archivo_url)) ?? null,
            created_at: d.created_at,
        }));
    }

    // Sin "descargar" el navegador lo muestra (visor / iframe); con "descargar" lo baja con su nombre original
    async urlOriginal(idGrupo: number, idDocumento: number, descargar: boolean)
    {
        const ruta = await this.obtenerRuta(idGrupo, idDocumento);
        const nombre = descargar ? this.nombreOriginal(ruta) : undefined;

        return { url: await this.storageService.obtenerUrlArchivo(ruta, nombre) };
    }

    async urlSubidaMiniatura(idGrupo: number, idDocumento: number)
    {
        const ruta = await this.obtenerRuta(idGrupo, idDocumento);

        if (!this.esImagen(ruta))
        {
            throw new BadRequestException('Este archivo no es una imagen.');
        }

        return { signedUrl: await this.storageService.crearUrlSubidaImagen(rutaMiniaturaRecurso(ruta), true) };
    }

    // La ruta sale de la base y se valida que el documento sea un recurso de ese grupo (no la elige el front)
    private async obtenerRuta(idGrupo: number, idDocumento: number): Promise<string>
    {
        const { data, error } = await this.sb.supabase
            .from('documentos')
            .select('archivo_url')
            .eq('id', idDocumento)
            .eq('id_grupo', idGrupo)
            .eq('tipo', TIPO_RECURSO_ADICIONAL)
            .maybeSingle();

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        if (!data?.archivo_url)
        {
            throw new NotFoundException('No se encontró el archivo.');
        }

        return data.archivo_url;
    }

    private extension(ruta: string): string
    {
        const nombre = ruta.split('/').pop() ?? '';
        const punto = nombre.lastIndexOf('.');

        return punto > 0 ? nombre.slice(punto + 1).toLowerCase() : '';
    }

    private esImagen(ruta: string): boolean
    {
        return EXTENSIONES_IMAGEN.includes(this.extension(ruta));
    }

    // Ventas lo guarda como recurso-{n}-{colegio}-{Date.now()}-{nombre}:
    // recursos_adicionales/recurso-2-Escuela-de-comercio-N-752-1797346759539-Presupuesto.pdf -> Presupuesto.pdf
    private nombreOriginal(ruta: string): string
    {
        const nombre = ruta.split('/').pop() ?? ruta;

        return nombre.replace(/^recurso-\d+-.*?-\d{13}-/, '') || nombre;
    }
}

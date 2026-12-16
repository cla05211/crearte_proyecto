import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { RecursoAdicional, RecursosAdicionalesService } from '../../../../../services/recursos-adicionales/recursos-adicionales-service';
import { StorageService } from '../../../../../services/storage/storage-service';
import { PermisosService } from '../../../../../services/permisos/permisos';
import { NotificationService } from '../../../../../shared/notifications/notification.service';
import { VisorBoceto } from '../../../../../shared/visor-boceto/visor-boceto';
import { generarMiniatura } from '../../../../../shared/miniatura/generar-miniatura';

interface ArchivoAbierto
{
    recurso: RecursoAdicional;
    url: string;
    // El iframe del PDF necesita la URL marcada como segura
    urlSegura: SafeResourceUrl;
}

// Recursos adicionales que se suben en Ventas (fotos y PDF).
// Las fotos se abren en el visor de bocetos y los PDF en el visor del navegador.
@Component({
    selector: 'app-recursos-adicionales',
    imports: [VisorBoceto],
    templateUrl: './recursos-adicionales.html',
    styleUrl: './recursos-adicionales.css',
})
export class RecursosAdicionales implements OnInit
{
    readonly idGrupo = input.required<number>();

    private readonly recursosService = inject(RecursosAdicionalesService);
    private readonly storageService = inject(StorageService);
    private readonly permisosService = inject(PermisosService);
    private readonly notificaciones = inject(NotificationService);
    private readonly sanitizer = inject(DomSanitizer);
    private readonly destroyRef = inject(DestroyRef);

    readonly cargando = signal(true);
    readonly recursos = signal<RecursoAdicional[]>([]);
    readonly miniaturas = signal<Record<number, string | null>>({});
    readonly generando = signal<Set<number>>(new Set());
    readonly abierto = signal<ArchivoAbierto | null>(null);
    readonly descargando = signal(false);

    private destruido = false;
    private readonly urlsLocales: string[] = [];

    constructor()
    {
        this.destroyRef.onDestroy(() => {
            this.destruido = true;
            this.urlsLocales.forEach(url => URL.revokeObjectURL(url));
        });
    }

    async ngOnInit(): Promise<void>
    {
        try
        {
            const recursos = await firstValueFrom(this.recursosService.listar(this.idGrupo()));
            this.recursos.set(recursos);
            this.miniaturas.set(Object.fromEntries(recursos.map(r => [r.id, r.urlMiniatura])));
        }
        catch
        {
            this.notificaciones.error({ title: 'Error', description: 'No se pudieron traer los recursos adicionales.' });
        }
        finally
        {
            this.cargando.set(false);
        }

        await this.generarMiniaturasFaltantes();
    }

    puedeDescargar(): boolean
    {
        return this.permisosService.tienePermiso('descargar_imagenes');
    }

    // Fotos subidas antes de que existieran las miniaturas: se generan una sola vez y de a una,
    // porque cada una baja el original completo (así no se descargan varios archivos pesados a la vez)
    private async generarMiniaturasFaltantes(): Promise<void>
    {
        const faltantes = this.recursos().filter(r => r.esImagen && !r.urlMiniatura);

        for (const recurso of faltantes)
        {
            if (this.destruido) return;

            this.cambiarGenerando(recurso.id, true);

            try
            {
                const { url } = await firstValueFrom(this.recursosService.urlVer(this.idGrupo(), recurso.id));
                const respuesta = await fetch(url);

                if (!respuesta.ok) throw new Error();

                const miniatura = await generarMiniatura(await respuesta.blob());
                const { signedUrl } = await firstValueFrom(this.recursosService.urlSubidaMiniatura(this.idGrupo(), recurso.id));
                await firstValueFrom(this.storageService.subirAUrlFirmada(signedUrl, miniatura));

                // Se muestra la recién generada desde memoria, sin volver a pedirla a Supabase
                const urlLocal = URL.createObjectURL(miniatura);
                this.urlsLocales.push(urlLocal);
                this.miniaturas.update(actuales => ({ ...actuales, [recurso.id]: urlLocal }));
            }
            catch
            {
                // Queda el ícono; se vuelve a intentar la próxima vez que se abra la pestaña
            }
            finally
            {
                this.cambiarGenerando(recurso.id, false);
            }
        }
    }

    // Ej: la URL firmada venció porque la pestaña quedó abierta más de una hora
    marcarMiniaturaRota(id: number): void
    {
        this.miniaturas.update(actuales => ({ ...actuales, [id]: null }));
    }

    async abrir(recurso: RecursoAdicional): Promise<void>
    {
        // Algo que no es foto ni PDF (no debería pasar): se descarga
        if (!recurso.esImagen && recurso.extension !== 'pdf')
        {
            await this.descargar(recurso);
            return;
        }

        try
        {
            // Se pide al abrir (y no al listar) para que la URL esté recién firmada
            const { url } = await firstValueFrom(this.recursosService.urlVer(this.idGrupo(), recurso.id));
            this.abierto.set({ recurso, url, urlSegura: this.sanitizer.bypassSecurityTrustResourceUrl(url) });
        }
        catch
        {
            this.notificaciones.error({ title: 'Error', description: 'No se pudo abrir el archivo.' });
        }
    }

    cerrar(): void
    {
        this.abierto.set(null);
    }

    async descargar(recurso: RecursoAdicional): Promise<void>
    {
        if (!this.puedeDescargar())
        {
            this.notificaciones.warning({ title: 'Sin permiso', description: 'No tenés permiso para descargar archivos.' });
            return;
        }

        this.descargando.set(true);

        try
        {
            // La URL viene con Content-Disposition: attachment, así que el navegador lo baja sin salir de la página
            // (y sin cargar el archivo entero en memoria como con fetch -> blob)
            const { url } = await firstValueFrom(this.recursosService.urlDescarga(this.idGrupo(), recurso.id));
            const link = document.createElement('a');
            link.href = url;
            link.click();
        }
        catch
        {
            this.notificaciones.error({ title: 'Error', description: 'No se pudo descargar el archivo.' });
        }
        finally
        {
            this.descargando.set(false);
        }
    }

    private cambiarGenerando(id: number, activo: boolean): void
    {
        this.generando.update(actuales => {
            const copia = new Set(actuales);
            if (activo) copia.add(id); else copia.delete(id);
            return copia;
        });
    }
}

import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { firstValueFrom, forkJoin } from 'rxjs';
import {
  DisenioWebDTO,
  ImagenWebDTO,
  PaginaWebService,
  SeccionWebDTO,
  TipoImagenWeb,
} from '../../services/pagina-web/pagina-web';
import { NotificationService } from '../../shared/notifications/notification.service';
import { ConfirmationService } from '../../services/confirmation/confirmation.service';
import { GaleriaFotos } from './galeria-fotos/galeria-fotos';
import { ArmadorCollage } from './armador-collage/armador-collage';

type Pestania = 'disenios' | 'imagenes';

interface FotoElegida
{
  archivo: File;
  preview: string;   // object URL para mostrarla antes de subir
}

// Contenido de la página web pública: diseños del catálogo y fotos de las secciones (Inicio, Pedí presupuesto).
// Todo se guarda al momento, pero la web recién lo muestra después de "Publicar cambios".
@Component({
  selector: 'app-pagina-web',
  imports: [GaleriaFotos, ArmadorCollage],
  templateUrl: './pagina-web.html',
  styleUrl: './pagina-web.css',
})
export class PaginaWeb
{
  private readonly paginaWebService = inject(PaginaWebService);
  private readonly notificaciones = inject(NotificationService);
  private readonly confirmacion = inject(ConfirmationService);

  readonly pestania = signal<Pestania>('disenios');

  readonly disenios = signal<DisenioWebDTO[]>([]);
  readonly secciones = signal<SeccionWebDTO[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');

  // Mensaje de lo que se está haciendo ("Subiendo fotos 2 de 5…"); mientras tanto se bloquean las acciones
  readonly ocupado = signal<string | null>(null);
  readonly publicando = signal(false);
  readonly cambiosSinPublicar = signal(false);

  // Diseño abierto para editar sus fotos
  readonly idSeleccionado = signal<number | null>(null);
  readonly seleccionado = computed(() => this.disenios().find(d => d.id === this.idSeleccionado()) ?? null);
  readonly nombreEdicion = signal('');

  // Armador de collages abierto: para qué sección y, si es para rearmar, qué imagen reemplaza
  readonly armador = signal<{ seccion: SeccionWebDTO; imagen: ImagenWebDTO | null } | null>(null);

  // Formulario de diseño nuevo
  readonly nombreNuevo = signal('');
  readonly fotosNuevas = signal<FotoElegida[]>([]);
  readonly puedeCrear = computed(() => !!this.nombreNuevo().trim() && this.fotosNuevas().length > 0 && !this.ocupado());

  constructor()
  {
    this.cargar();
    inject(DestroyRef).onDestroy(() => this.limpiarFotosNuevas());
  }

  private cargar()
  {
    forkJoin([this.paginaWebService.listarDisenios(), this.paginaWebService.listarSecciones()])
      .subscribe({
        next: ([disenios, secciones]) =>
        {
          this.disenios.set(disenios);
          this.secciones.set(secciones);
          this.error.set('');
          this.cargando.set(false);
        },
        error: (err) =>
        {
          this.error.set(err?.error?.message ?? 'No se pudo cargar el contenido de la página.');
          this.cargando.set(false);
        },
      });
  }

  private async recargar()
  {
    const [disenios, secciones] = await firstValueFrom(
      forkJoin([this.paginaWebService.listarDisenios(), this.paginaWebService.listarSecciones()]));
    this.disenios.set(disenios);
    this.secciones.set(secciones);
  }

  // Corre una acción que cambia el contenido: bloquea la pantalla, avisa si falla y vuelve a traer los datos
  private async ejecutar(mensaje: string, accion: () => Promise<unknown>, exito?: string): Promise<boolean>
  {
    if (this.ocupado()) return false;

    this.ocupado.set(mensaje);

    try
    {
      await accion();
      this.cambiosSinPublicar.set(true);
      if (exito) this.notificaciones.success({ title: exito, description: 'Acordate de publicar los cambios para verlos en la página.' });
      return true;
    }
    catch (err: any)
    {
      this.notificaciones.error({
        title: 'No se pudo guardar',
        description: err?.error?.message ?? err?.message ?? 'Probá de nuevo en unos minutos.',
      });
      return false;
    }
    finally
    {
      await this.recargar().catch(() => {});
      this.ocupado.set(null);
    }
  }

  private async subir(tipo: TipoImagenWeb, archivos: File[]): Promise<string[]>
  {
    return this.paginaWebService.subirFotos(tipo, archivos, (subidas) =>
      this.ocupado.set(`Subiendo fotos ${Math.min(subidas + 1, archivos.length)} de ${archivos.length}…`));
  }

  //--- Diseños ---

  elegirFotosNuevas(evento: Event)
  {
    const campo = evento.target as HTMLInputElement;
    const archivos = Array.from(campo.files ?? []);
    campo.value = '';

    this.fotosNuevas.update(actuales => [
      ...actuales,
      ...archivos.map(archivo => ({ archivo, preview: URL.createObjectURL(archivo) })),
    ]);
  }

  quitarFotoNueva(indice: number)
  {
    this.fotosNuevas.update(actuales =>
    {
      URL.revokeObjectURL(actuales[indice].preview);
      return actuales.filter((_, i) => i !== indice);
    });
  }

  private limpiarFotosNuevas()
  {
    this.fotosNuevas().forEach(f => URL.revokeObjectURL(f.preview));
    this.fotosNuevas.set([]);
  }

  async crearDisenio()
  {
    if (!this.puedeCrear()) return;

    const nombre = this.nombreNuevo().trim();
    const archivos = this.fotosNuevas().map(f => f.archivo);
    let idNuevo: number | null = null;

    const ok = await this.ejecutar(`Subiendo fotos 1 de ${archivos.length}…`, async () =>
    {
      const rutas = await this.subir('disenio', archivos);
      this.ocupado.set('Guardando el diseño…');
      idNuevo = (await firstValueFrom(this.paginaWebService.crearDisenio(nombre, rutas))).idDisenio;
    }, `Se agregó ${nombre}`);

    if (ok)
    {
      this.nombreNuevo.set('');
      this.limpiarFotosNuevas();
      this.abrirDisenio(idNuevo);
    }
  }

  abrirDisenio(idDisenio: number | null)
  {
    this.idSeleccionado.set(idDisenio);
    this.nombreEdicion.set(this.seleccionado()?.nombre ?? '');
    window.scrollTo({ top: 0 });
  }

  async moverDisenio(indice: number, delta: number)
  {
    const ids = this.moverEnLista(this.disenios(), indice, delta).map(d => d.id);
    await this.ejecutar('Guardando el orden…', () => firstValueFrom(this.paginaWebService.ordenarDisenios(ids)));
  }

  async renombrarDisenio(disenio: DisenioWebDTO)
  {
    const nombre = this.nombreEdicion().trim();
    if (!nombre || nombre === disenio.nombre) return;

    await this.ejecutar('Guardando el nombre…',
      () => firstValueFrom(this.paginaWebService.renombrarDisenio(disenio.id, nombre)), 'Se cambió el nombre');
  }

  async eliminarDisenio(disenio: DisenioWebDTO)
  {
    const confirmado = await this.confirmacion.confirm({
      title: `¿Eliminar ${disenio.nombre}?`,
      description: 'Se borran el diseño y todas sus fotos. No se puede deshacer.',
    });
    if (!confirmado) return;

    const ok = await this.ejecutar('Eliminando el diseño…',
      () => firstValueFrom(this.paginaWebService.eliminarDisenio(disenio.id)), `Se eliminó ${disenio.nombre}`);

    if (ok) this.abrirDisenio(null);
  }

  async agregarFotosDisenio(disenio: DisenioWebDTO, archivos: File[])
  {
    await this.ejecutar(`Subiendo fotos 1 de ${archivos.length}…`, async () =>
    {
      const rutas = await this.subir('disenio', archivos);
      await firstValueFrom(this.paginaWebService.agregarImagenesDisenio(disenio.id, rutas));
    }, 'Se agregaron las fotos');
  }

  //--- Secciones ---

  async agregarFotosSeccion(seccion: SeccionWebDTO, archivos: File[])
  {
    const lugar = seccion.maximo - seccion.imagenes.length;

    if (archivos.length > lugar)
    {
      this.notificaciones.warning({
        title: 'Demasiadas fotos',
        description: `${seccion.nombre} admite ${lugar === 1 ? '1 foto más' : lugar + ' fotos más'}.`,
      });
      return;
    }

    await this.ejecutar(`Subiendo fotos 1 de ${archivos.length}…`, async () =>
    {
      const rutas = await this.subir(seccion.tipo, archivos);
      await firstValueFrom(this.paginaWebService.agregarImagenesSeccion(seccion.tipo, rutas));
    }, 'Se agregaron las fotos');
  }

  //--- Collages (Experiencia Crearte) ---

  abrirArmador(seccion: SeccionWebDTO, imagen: ImagenWebDTO | null)
  {
    this.armador.set({ seccion, imagen });
  }

  async guardarCollage(collage: { grande: Blob; chica: Blob })
  {
    const datos = this.armador();
    if (!datos) return;

    const ok = await this.ejecutar('Subiendo el collage…', async () =>
    {
      const ruta = await this.paginaWebService.subirVersiones(datos.seccion.tipo, collage);

      if (datos.imagen)
      {
        await firstValueFrom(this.paginaWebService.reemplazarImagen(datos.imagen.id, ruta));
      }
      else
      {
        await firstValueFrom(this.paginaWebService.agregarImagenesSeccion(datos.seccion.tipo, [ruta]));
      }
    }, datos.imagen ? 'Se rearmó el collage' : 'Se agregó el collage');

    if (ok) this.armador.set(null);
  }

    //--- Fotos (de diseños y de secciones) ---

  async moverFoto(imagenes: ImagenWebDTO[], indice: number, delta: number)
  {
    const ids = this.moverEnLista(imagenes, indice, delta).map(i => i.id);
    await this.ejecutar('Guardando el orden…', () => firstValueFrom(this.paginaWebService.ordenarImagenes(ids)));
  }

  async reemplazarFoto(tipo: TipoImagenWeb, imagen: ImagenWebDTO, archivo: File)
  {
    await this.ejecutar('Subiendo la foto…', async () =>
    {
      const ruta = await this.paginaWebService.subirFoto(tipo, archivo);
      await firstValueFrom(this.paginaWebService.reemplazarImagen(imagen.id, ruta));
    }, 'Se reemplazó la foto');
  }

  async eliminarFoto(imagen: ImagenWebDTO)
  {
    const confirmado = await this.confirmacion.confirm({
      title: '¿Eliminar la foto?',
      description: 'No se puede deshacer.',
    });
    if (!confirmado) return;

    await this.ejecutar('Eliminando la foto…',
      () => firstValueFrom(this.paginaWebService.eliminarImagen(imagen.id)), 'Se eliminó la foto');
  }

  //--- Publicar ---

  async publicar()
  {
    const confirmado = await this.confirmacion.confirm({
      title: '¿Publicar los cambios?',
      description: 'La página se vuelve a armar con los diseños y fotos de acá. Tarda unos minutos en verse.',
    });
    if (!confirmado) return;

    this.publicando.set(true);
    this.paginaWebService.publicar().subscribe({
      next: () =>
      {
        this.publicando.set(false);
        this.cambiosSinPublicar.set(false);
        this.notificaciones.success({ title: 'Publicando', description: 'En unos minutos los cambios se ven en la página.' });
      },
      error: (err) =>
      {
        this.publicando.set(false);
        this.notificaciones.error({ title: 'No se pudo publicar', description: err?.error?.message ?? 'Probá de nuevo en unos minutos.' });
      },
    });
  }

  private moverEnLista<T>(lista: T[], indice: number, delta: number): T[]
  {
    const copia = [...lista];
    const destino = indice + delta;
    if (destino < 0 || destino >= copia.length) return copia;
    [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
    return copia;
  }
}

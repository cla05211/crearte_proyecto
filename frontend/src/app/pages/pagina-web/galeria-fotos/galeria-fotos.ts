import { Component, input, output } from '@angular/core';
import { ImagenWebDTO } from '../../../services/pagina-web/pagina-web';

// Grilla de fotos de un diseño o de una sección de la web, con acciones para ordenar, reemplazar, eliminar y agregar.
// No llama al back: avisa con outputs y la página se encarga.
@Component({
  selector: 'app-galeria-fotos',
  templateUrl: './galeria-fotos.html',
  styleUrl: './galeria-fotos.css',
})
export class GaleriaFotos
{
  readonly imagenes = input.required<ImagenWebDTO[]>();
  readonly minimo = input(1);
  readonly maximo = input(20);
  readonly ocupado = input(false);
  // Nombre del lugar de cada foto en la página, en orden (ej: en los diseños la 1 es la principal)
  readonly etiquetas = input<string[]>([]);
  // Secciones de collages: las imágenes las arma el sistema, así que agregar y reemplazar abren el armador
  readonly collage = input(false);

  readonly mover = output<{ indice: number; delta: number }>();
  readonly reemplazar = output<{ imagen: ImagenWebDTO; archivo: File }>();
  readonly eliminar = output<ImagenWebDTO>();
  readonly agregar = output<File[]>();
  // Solo en modo collage: null = collage nuevo, o la imagen a reemplazar
  readonly pedirCollage = output<ImagenWebDTO | null>();

  etiqueta(indice: number): string
  {
    return this.etiquetas()[indice] ?? '';
  }

  elegirReemplazo(imagen: ImagenWebDTO, evento: Event)
  {
    const campo = evento.target as HTMLInputElement;
    const archivo = campo.files?.[0];
    campo.value = '';

    if (archivo)
    {
      this.reemplazar.emit({ imagen, archivo });
    }
  }

  elegirNuevas(evento: Event)
  {
    const campo = evento.target as HTMLInputElement;
    const archivos = Array.from(campo.files ?? []);
    campo.value = '';

    if (archivos.length)
    {
      this.agregar.emit(archivos);
    }
  }
}

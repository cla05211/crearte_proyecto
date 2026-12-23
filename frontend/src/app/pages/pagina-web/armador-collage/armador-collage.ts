import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { armarCollageWeb, MAXIMO_FOTOS_COLLAGE, MINIMO_FOTOS_COLLAGE } from '../../../shared/miniatura/collage-web';

interface FotoElegida
{
  archivo: File;
  preview: string;   // object URL de la foto suelta
}

// Ventana para armar un collage: se eligen de 3 a 5 fotos, se ordenan (la 1 va grande)
// y se ve cómo queda en compu y en celular antes de guardarlo. No sube nada: devuelve las dos imágenes.
@Component({
  selector: 'app-armador-collage',
  templateUrl: './armador-collage.html',
  styleUrl: './armador-collage.css',
})
export class ArmadorCollage
{
  readonly titulo = input('Nuevo collage');
  readonly ocupado = input(false);

  readonly guardar = output<{ grande: Blob; chica: Blob }>();
  readonly cancelar = output<void>();

  readonly minimo = MINIMO_FOTOS_COLLAGE;
  readonly maximo = MAXIMO_FOTOS_COLLAGE;

  readonly fotos = signal<FotoElegida[]>([]);
  readonly resultado = signal<{ grande: Blob; chica: Blob; urlGrande: string; urlChica: string } | null>(null);
  readonly armando = signal(false);
  readonly error = signal('');

  // Para descartar un armado viejo si mientras tanto cambiaron las fotos
  private version = 0;

  constructor()
  {
    inject(DestroyRef).onDestroy(() =>
    {
      this.fotos().forEach(f => URL.revokeObjectURL(f.preview));
      this.limpiarResultado();
    });
  }

  elegirFotos(evento: Event)
  {
    const campo = evento.target as HTMLInputElement;
    const lugar = this.maximo - this.fotos().length;
    const archivos = Array.from(campo.files ?? []);
    campo.value = '';

    if (archivos.length > lugar)
    {
      this.error.set(`El collage lleva hasta ${this.maximo} fotos: se agregaron solo las primeras ${lugar}.`);
    }

    this.fotos.update(actuales => [
      ...actuales,
      ...archivos.slice(0, lugar).map(archivo => ({ archivo, preview: URL.createObjectURL(archivo) })),
    ]);
    this.rearmar();
  }

  quitar(indice: number)
  {
    this.fotos.update(actuales =>
    {
      URL.revokeObjectURL(actuales[indice].preview);
      return actuales.filter((_, i) => i !== indice);
    });
    this.rearmar();
  }

  mover(indice: number, delta: number)
  {
    const destino = indice + delta;
    if (destino < 0 || destino >= this.fotos().length) return;

    this.fotos.update(actuales =>
    {
      const copia = [...actuales];
      [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
      return copia;
    });
    this.rearmar();
  }

  confirmar()
  {
    const resultado = this.resultado();
    if (resultado) this.guardar.emit({ grande: resultado.grande, chica: resultado.chica });
  }

  private async rearmar()
  {
    const version = ++this.version;
    this.limpiarResultado();

    const fotos = this.fotos();
    if (fotos.length < this.minimo)
    {
      if (fotos.length) this.error.set('');
      return;
    }

    this.armando.set(true);

    try
    {
      const collage = await armarCollageWeb(fotos.map(f => f.archivo));
      if (version !== this.version) return;

      this.resultado.set({ ...collage, urlGrande: URL.createObjectURL(collage.grande), urlChica: URL.createObjectURL(collage.chica) });
      this.error.set('');
    }
    catch (err: any)
    {
      if (version !== this.version) return;
      this.error.set(err?.message?.startsWith('Este navegador') || err?.message?.startsWith('El collage')
        ? err.message
        : 'No se pudo leer alguna de las fotos. Probá con fotos JPG o PNG.');
    }
    finally
    {
      if (version === this.version) this.armando.set(false);
    }
  }

  private limpiarResultado()
  {
    const resultado = this.resultado();
    if (resultado)
    {
      URL.revokeObjectURL(resultado.urlGrande);
      URL.revokeObjectURL(resultado.urlChica);
      this.resultado.set(null);
    }
  }
}

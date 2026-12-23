import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { prepararFotoWeb, TAMANIOS_DISENIO, TAMANIOS_SECCION } from '../../shared/miniatura/foto-web';

// Contenido de la página web pública (proyecto pagina_web): diseños del catálogo y fotos de las secciones.
// Los cambios se ven en la web después de "Publicar cambios" (vuelve a hacer el build en Vercel).

export type TipoImagenWeb = 'disenio' | 'home' | 'presupuesto' | 'experiencia' | 'sobre';

export interface ImagenWebDTO
{
  id: number;
  orden: number;
  url: string;        // grande
  urlChica: string;
}

export interface DisenioWebDTO
{
  id: number;
  nombre: string;
  orden: number;
  imagenes: ImagenWebDTO[];
}

export interface SeccionWebDTO
{
  tipo: TipoImagenWeb;
  nombre: string;
  descripcion: string;
  minimo: number;
  maximo: number;
  collage?: boolean;       // cada imagen es un collage que arma el sistema (grande = horizontal, chica = vertical)
  etiquetas?: string[];    // nombre del lugar de cada foto en la página, en orden
  imagenes: ImagenWebDTO[];
}

@Injectable({
  providedIn: 'root',
})
export class PaginaWebService
{
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/web-contenido`;

  //--- Diseños ---

  listarDisenios()
  {
    return this.http.get<DisenioWebDTO[]>(`${this.url}/disenios`);
  }

  crearDisenio(nombre: string, rutas: string[])
  {
    return this.http.post<{ idDisenio: number }>(`${this.url}/disenios`, { nombre, rutas });
  }

  renombrarDisenio(idDisenio: number, nombre: string)
  {
    return this.http.patch<{ idDisenio: number }>(`${this.url}/disenios/${idDisenio}`, { nombre });
  }

  eliminarDisenio(idDisenio: number)
  {
    return this.http.delete<{ idDisenio: number }>(`${this.url}/disenios/${idDisenio}`);
  }

  ordenarDisenios(ids: number[])
  {
    return this.http.put<{ ok: boolean }>(`${this.url}/disenios/orden`, { ids });
  }

  agregarImagenesDisenio(idDisenio: number, rutas: string[])
  {
    return this.http.post<{ idDisenio: number }>(`${this.url}/disenios/${idDisenio}/imagenes`, { rutas });
  }

  //--- Secciones ---

  listarSecciones()
  {
    return this.http.get<SeccionWebDTO[]>(`${this.url}/secciones`);
  }

  agregarImagenesSeccion(tipo: TipoImagenWeb, rutas: string[])
  {
    return this.http.post<{ tipo: TipoImagenWeb }>(`${this.url}/secciones/${tipo}/imagenes`, { rutas });
  }

  //--- Fotos (de diseños y de secciones) ---

  reemplazarImagen(idImagen: number, ruta: string)
  {
    return this.http.put<{ idImagen: number }>(`${this.url}/imagenes/${idImagen}`, { ruta });
  }

  eliminarImagen(idImagen: number)
  {
    return this.http.delete<{ idImagen: number }>(`${this.url}/imagenes/${idImagen}`);
  }

  ordenarImagenes(ids: number[])
  {
    return this.http.put<{ ok: boolean }>(`${this.url}/imagenes/orden`, { ids });
  }

  publicar()
  {
    return this.http.post<{ ok: boolean }>(`${this.url}/publicar`, {});
  }

  // Achica la foto a WebP (grande y chica), pide las URLs firmadas y sube las dos directo a Supabase.
  // Devuelve la ruta para mandarle al back (crear diseño, agregar fotos o reemplazar).
  async subirFoto(tipo: TipoImagenWeb, archivo: File): Promise<string>
  {
    const fotos = await prepararFotoWeb(archivo, tipo === 'disenio' ? TAMANIOS_DISENIO : TAMANIOS_SECCION);
    return this.subirVersiones(tipo, fotos);
  }

  // Sube la versión grande y la chica ya preparadas (fotos achicadas o un collage armado)
  async subirVersiones(tipo: TipoImagenWeb, fotos: { grande: Blob; chica: Blob }): Promise<string>
  {
    const { ruta, signedUrl, signedUrlChica } = await firstValueFrom(
      this.http.post<{ ruta: string; signedUrl: string; signedUrlChica: string }>(`${this.url}/url-subida`, { tipo }));

    // PUT directo a Supabase con la URL firmada (no pasa por Nest)
    await Promise.all([
      firstValueFrom(this.http.put(signedUrl, fotos.grande, { headers: { 'Content-Type': 'image/webp' } })),
      firstValueFrom(this.http.put(signedUrlChica, fotos.chica, { headers: { 'Content-Type': 'image/webp' } })),
    ]);

    return ruta;
  }

  // Sube varias en orden (una por vez, para no saturar la conexión), avisando el progreso
  async subirFotos(tipo: TipoImagenWeb, archivos: File[], alAvanzar?: (subidas: number) => void): Promise<string[]>
  {
    const rutas: string[] = [];

    for (const archivo of archivos)
    {
      rutas.push(await this.subirFoto(tipo, archivo));
      alAvanzar?.(rutas.length);
    }

    return rutas;
  }
}

import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface RecursoAdicional
{
    id: number;
    nombre: string;
    extension: string;
    esImagen: boolean;
    urlMiniatura: string | null;
    created_at: string;
}

@Injectable({
  providedIn: 'root',
})
export class RecursosAdicionalesService
{
    private readonly http = inject(HttpClient);
    private readonly base = `${environment.apiUrl}/recursos-adicionales`;

    listar(idGrupo: number)
    {
        return this.http.get<RecursoAdicional[]>(`${this.base}/${idGrupo}`);
    }

    urlVer(idGrupo: number, idDocumento: number)
    {
        return this.http.get<{ url: string }>(`${this.base}/${idGrupo}/${idDocumento}/url-ver`);
    }

    urlDescarga(idGrupo: number, idDocumento: number)
    {
        return this.http.get<{ url: string }>(`${this.base}/${idGrupo}/${idDocumento}/url-descarga`);
    }

    urlSubidaMiniatura(idGrupo: number, idDocumento: number)
    {
        return this.http.post<{ signedUrl: string }>(`${this.base}/${idGrupo}/${idDocumento}/url-subida-miniatura`, null);
    }
}

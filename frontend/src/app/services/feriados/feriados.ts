import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';

// Fechas "YYYY-MM-DD" que no se trabajan en ese año (feriados y días no laborables de la empresa)
export interface FeriadosAnioDTO
{
  anio: number;
  fechas: string[];
}

export interface CambiarDiaDTO
{
  fecha: string;
  feriado: boolean;   // true = quedó como no hábil
}

export interface ImportarFeriadosDTO
{
  anio: number;
  agregados: number;
}

@Injectable({
  providedIn: 'root',
})
export class FeriadosService
{
  private readonly http = inject(HttpClient);

  traerFeriados(anio: number)
  {
    const params = new HttpParams().set('anio', anio);
    return this.http.get<FeriadosAnioDTO>(`${environment.apiUrl}/feriados`, { params });
  }

  cambiarDia(fecha: string)
  {
    return this.http.post<CambiarDiaDTO>(`${environment.apiUrl}/feriados/cambiar`, { fecha });
  }

  importarOficiales(anio: number)
  {
    const params = new HttpParams().set('anio', anio);
    return this.http.post<ImportarFeriadosDTO>(`${environment.apiUrl}/feriados/importar`, null, { params });
  }
}

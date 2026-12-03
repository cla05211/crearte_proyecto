import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ConsultaAsignadaDTO, ConsultaDTO, ConsultasDiaLaboralDTO, NuevaConsultaDTO } from './dto/dto';
import { ModificarVendedora } from './dto/ModficarVendedora.dto';

@Injectable({
  providedIn: 'root',
})
export class ConsultasService
{
  http = inject(HttpClient);

  enviarConsulta(consulta: NuevaConsultaDTO)
  {
    return this.http.post<ConsultaAsignadaDTO>(`${environment.apiUrl}/consultas`, consulta);
  }

  traerConsultasDiasLaborales()
  {
    return this.http.get<ConsultasDiaLaboralDTO[]>(`${environment.apiUrl}/consultas/hoy`);
  }

  buscarConsultas(busqueda: string)
  {
    const params = new HttpParams().set('q', busqueda);
    return this.http.get<ConsultaDTO[]>(`${environment.apiUrl}/consultas/buscar`, { params });
  }

  traerCriteriosVendedora(id:number)
  {
    return this.http.get<ModificarVendedora>(`${environment.apiUrl}/consultas/criterios/${id}`);
  }

  modificarVendedora(dto: ModificarVendedora, idVendedora:number)
  {
    return this.http.patch(`${environment.apiUrl}/consultas/criterios/${idVendedora}`, dto);
  }
}

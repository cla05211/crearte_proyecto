import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { contentDisposition } from '../common/content-disposition';
import { ConsultasService } from './consultas.service';
import { InsertarConsultaDto } from './dto/InsertarConsultaDto.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermisosGuard } from '../permisos/guards/permisos.guard';
import { RequierePermiso } from '../permisos/requiere_permismos.decorator';
import { ModificarVendedora } from './dto/ModficarVendedora.dto';
import { EstadisticasConsultasDTO } from './dto/EstadisticasConsultas.dto';
import { AsignarConsultaDTO, PorAsignarResponseDTO } from './dto/PorAsignar.dto';

@Controller('consultas')
export class ConsultasController 
{
    private static readonly ROL_VENTAS = 2;

    constructor(private readonly consultasService: ConsultasService) {}

    @Post()
    async agregarConsulta(@Body() dto: InsertarConsultaDto)
    {
        return await this.consultasService.agregarConsulta(dto);
    }

    @Get('/hoy')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('ver_consultas')
    async traerConsultasDiasLaborales(@Req() req)
    {
        return await this.consultasService.traerConsultasDiasLaborales(this.vendedoraAFiltrar(req));
    }

    @Get('/buscar')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('ver_consultas')
    async traerConsulta(@Req() req, @Query('q') busqueda?: string)
    {
        return await this.consultasService.traerConsulta(this.vendedoraAFiltrar(req), busqueda);
    }

    @Get('/criterios/:id')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('ver_usuarios')
    async traerCriteriosVendedora(@Param('id', ParseIntPipe) id:number)
    {
        return await this.consultasService.traerCriteriosVendedora(id);
    }

    @Patch('/criterios/:id')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('ver_usuarios')
    async modificarVendedora(@Param ('id', ParseIntPipe) id:number ,@Body() dto: ModificarVendedora)
    {
        return this.consultasService.modificarVendedora(dto,id);
    }

    @Get('/estadisticas')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('ver_estadisticas')
    async traerEstadisticasConsultas(@Query('anio') anio?: string): Promise<EstadisticasConsultasDTO>
    {
        return await this.consultasService.traerEstadisticasConsultas(anio ? Number(anio) : undefined);
    }

    @Get('/estadisticas/excel')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('ver_estadisticas')
    async descargarExcelEstadisticas(@Res() res: Response, @Query('anio') anio?: string)
    {
        const { buffer, nombreArchivo } = await this.consultasService.generarExcelEstadisticas(anio ? Number(anio) : undefined);

        res.set({
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': contentDisposition('attachment', nombreArchivo),
        });
        res.send(buffer);
    }

    // Consultas sin vendedora (excedentes y fuera de horario) para que el supervisor las asigne
    @Get('/por-asignar')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('asignar_consultas')
    async traerPorAsignar(): Promise<PorAsignarResponseDTO>
    {
        return await this.consultasService.traerPorAsignar();
    }

    @Patch('/:id/asignar')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('asignar_consultas')
    async asignarConsulta(@Param('id', ParseIntPipe) id: number, @Body() dto: AsignarConsultaDTO)
    {
        await this.consultasService.asignarConsultaManual(id, dto?.id_vendedora);
    }

    @Delete('/:id')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('asignar_consultas')
    async eliminarConsulta(@Param('id', ParseIntPipe) id: number)
    {
        return this.consultasService.eliminarConsulta(id);
    }

    private vendedoraAFiltrar(req): number | null
    {
        return req.usuario.rol === ConsultasController.ROL_VENTAS ? req.usuario.id : null;
    }
}

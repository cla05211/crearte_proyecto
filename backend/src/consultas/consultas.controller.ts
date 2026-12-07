import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ConsultasService } from './consultas.service';
import { InsertarConsultaDto } from './dto/InsertarConsultaDto.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermisosGuard } from '../permisos/guards/permisos.guard';
import { RequierePermiso } from '../permisos/requiere_permismos.decorator';
import { ModificarVendedora } from './dto/ModficarVendedora.dto';
import { EstadisticasConsultasDTO } from './dto/EstadisticasConsultas.dto';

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

    private vendedoraAFiltrar(req): number | null
    {
        return req.usuario.rol === ConsultasController.ROL_VENTAS ? req.usuario.id : null;
    }
}

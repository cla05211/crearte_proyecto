import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { FeriadosService } from './feriados.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermisosGuard } from '../permisos/guards/permisos.guard';
import { RequierePermiso } from '../permisos/requiere_permismos.decorator';
import { CambiarDiaResponseDTO, FeriadosAnioDTO, ImportarFeriadosResponseDTO } from './dto/Feriados.dto';

// Pestaña Consultas > Feriados. Mismo permiso que "Por asignar": quien reparte las consultas sabe qué días no se trabaja.
@Controller('feriados')
export class FeriadosController
{
    constructor(private readonly feriadosService: FeriadosService) {}

    @Get()
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('asignar_consultas')
    async listar(@Query('anio') anio?: string): Promise<FeriadosAnioDTO>
    {
        return await this.feriadosService.listar(anio);
    }

    @Post('/cambiar')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('asignar_consultas')
    async cambiarDia(@Body() body: { fecha: string }): Promise<CambiarDiaResponseDTO>
    {
        return await this.feriadosService.cambiarDia(body?.fecha);
    }

    @Post('/importar')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('asignar_consultas')
    async importarOficiales(@Query('anio') anio?: string): Promise<ImportarFeriadosResponseDTO>
    {
        return await this.feriadosService.importarOficiales(anio);
    }
}

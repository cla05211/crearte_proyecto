import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { contentDisposition } from '../common/content-disposition';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RequierePermiso } from '../permisos/requiere_permismos.decorator';
import { MovimientoCajaDTO } from './dto/movimientoCaja.dto';
import { MovimientosCajaService } from './movimientos-caja.service';
import { PermisosGuard } from '../permisos/guards/permisos.guard';
import { MovimientoCajaResponseDTO } from './dto/movimientoCajaResponse.dto';

@Controller('movimientos-caja')
export class MovimientosCajaController 
{
    constructor(private movimientosCajaService: MovimientosCajaService){}

    @Post('')
    @UseGuards(AuthGuard,PermisosGuard)
    @RequierePermiso('ver_caja')
    async agregarMovimiento(@Body() dto: MovimientoCajaDTO):Promise<number>
    {
        return await this.movimientosCajaService.crearMovimiento(dto);
    }
    
    @Get ('')
    @UseGuards(AuthGuard,PermisosGuard)
    @RequierePermiso('ver_caja')
    async obtenerPedidosVentas(@Query('rangoDesde', ParseIntPipe) rangoDesde: number, @Query('rangoHasta', ParseIntPipe) rangoHasta: number, @Query('busqueda') busqueda?: string, @Query('tipo') tipo?: string, @Query('categoria') categoria?: string):Promise<MovimientoCajaResponseDTO[]>
    {
        return await this.movimientosCajaService.traerMovimientosBusqueda(rangoDesde, rangoHasta, busqueda, tipo, categoria);
    }

    @Get('/excel')
    @UseGuards(AuthGuard,PermisosGuard)
    @RequierePermiso('ver_caja')
    async descargarExcelMensual(@Query('anio', ParseIntPipe) anio: number, @Query('mes', ParseIntPipe) mes: number, @Res() res: Response)
    {
        const { buffer, nombreArchivo } = await this.movimientosCajaService.generarExcelMensual(anio, mes);

        res.set({
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': contentDisposition('attachment', nombreArchivo),
        });
        res.send(buffer);
    }

    @Get('/ingresos')
    @UseGuards(AuthGuard,PermisosGuard)
    @RequierePermiso('ver_bancos')
    async obtenerTotalIngresos()
    {
        return await this.movimientosCajaService.obtenerTotalIngresos();
    }

    @Get('/egresos')
    @UseGuards(AuthGuard,PermisosGuard)
    @RequierePermiso('ver_bancos')
    async obtenerTotalEgresos()
    {
        return await this.movimientosCajaService.obtenerTotalEgresos();
    }

    @Patch(':id')
    @UseGuards(AuthGuard,PermisosGuard)
    @RequierePermiso('ver_caja')
    async modificarMovimiento(@Param('id')id: number, @Body() dto: MovimientoCajaDTO)
    {
        return this.movimientosCajaService.modificarMovimiento(id, dto);
    }

    @Delete(':id')
    @UseGuards(AuthGuard,PermisosGuard)
    @RequierePermiso('ver_caja')
    async eliminarMovimiento(@Param('id')id: number)
    {
        return this.movimientosCajaService.eliminarMovimiento(id);
    }
}

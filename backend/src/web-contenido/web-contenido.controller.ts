import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermisosGuard } from '../permisos/guards/permisos.guard';
import { RequierePermiso } from '../permisos/requiere_permismos.decorator';
import { WebContenidoService } from './web-contenido.service';
import {
    AgregarImagenesWebDTO,
    CrearDisenioWebDTO,
    OrdenarWebDTO,
    PedirUrlSubidaWebDTO,
    ReemplazarImagenWebDTO,
    RenombrarDisenioWebDTO,
} from './dto/web-contenido.dto';

// Página web del sistema: diseños del catálogo y fotos de las secciones de la web pública.
// Todo pide el permiso editar_web, menos "publico", que lo usa el build de la web y no tiene login.
@Controller('web-contenido')
export class WebContenidoController
{
    constructor(private webContenidoService: WebContenidoService) {}

    @Get('publico')
    async contenidoPublico()
    {
        return await this.webContenidoService.contenidoPublico();
    }

    @Post('url-subida')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async crearUrlSubida(@Body() dto: PedirUrlSubidaWebDTO)
    {
        return await this.webContenidoService.crearUrlSubida(dto);
    }

    @Post('publicar')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async publicar()
    {
        return await this.webContenidoService.publicar();
    }

    //--- Diseños ---

    @Get('disenios')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async listarDisenios()
    {
        return await this.webContenidoService.listarDisenios();
    }

    @Post('disenios')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async crearDisenio(@Body() dto: CrearDisenioWebDTO)
    {
        return await this.webContenidoService.crearDisenio(dto);
    }

    // Va antes de 'disenios/:idDisenio' para que "orden" no se tome como id
    @Put('disenios/orden')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async ordenarDisenios(@Body() dto: OrdenarWebDTO)
    {
        return await this.webContenidoService.ordenarDisenios(dto);
    }

    @Patch('disenios/:idDisenio')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async renombrarDisenio(@Param('idDisenio', ParseIntPipe) idDisenio: number, @Body() dto: RenombrarDisenioWebDTO)
    {
        return await this.webContenidoService.renombrarDisenio(idDisenio, dto);
    }

    @Delete('disenios/:idDisenio')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async eliminarDisenio(@Param('idDisenio', ParseIntPipe) idDisenio: number)
    {
        return await this.webContenidoService.eliminarDisenio(idDisenio);
    }

    @Post('disenios/:idDisenio/imagenes')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async agregarImagenesDisenio(@Param('idDisenio', ParseIntPipe) idDisenio: number, @Body() dto: AgregarImagenesWebDTO)
    {
        return await this.webContenidoService.agregarImagenesDisenio(idDisenio, dto);
    }

    //--- Secciones ---

    @Get('secciones')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async listarSecciones()
    {
        return await this.webContenidoService.listarSecciones();
    }

    @Post('secciones/:tipo/imagenes')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async agregarImagenesSeccion(@Param('tipo') tipo: string, @Body() dto: AgregarImagenesWebDTO)
    {
        return await this.webContenidoService.agregarImagenesSeccion(tipo, dto);
    }

    //--- Fotos (de diseños y de secciones) ---

    // Va antes de 'imagenes/:idImagen' para que "orden" no se tome como id
    @Put('imagenes/orden')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async ordenarImagenes(@Body() dto: OrdenarWebDTO)
    {
        return await this.webContenidoService.ordenarImagenes(dto);
    }

    @Put('imagenes/:idImagen')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async reemplazarImagen(@Param('idImagen', ParseIntPipe) idImagen: number, @Body() dto: ReemplazarImagenWebDTO)
    {
        return await this.webContenidoService.reemplazarImagen(idImagen, dto);
    }

    @Delete('imagenes/:idImagen')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('editar_web')
    async eliminarImagen(@Param('idImagen', ParseIntPipe) idImagen: number)
    {
        return await this.webContenidoService.eliminarImagen(idImagen);
    }
}

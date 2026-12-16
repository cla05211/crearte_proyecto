import { Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PermisosGuard } from '../permisos/guards/permisos.guard';
import { RequierePermiso } from '../permisos/requiere_permismos.decorator';
import { RecursosAdicionalesService } from './recursos-adicionales.service';

@Controller('recursos-adicionales')
export class RecursosAdicionalesController
{
    constructor(private recursosService: RecursosAdicionalesService){}

    // Lista de recursos del grupo con la URL de la miniatura (null si es PDF o si todavía no tiene)
    @Get(':idGrupo')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('ver_clientes_presupuesto')
    async listar(@Param('idGrupo', ParseIntPipe) idGrupo: number)
    {
        return await this.recursosService.listar(idGrupo);
    }

    // URL para verlo en el navegador (visor de fotos / PDF), sin descargarlo
    @Get(':idGrupo/:idDocumento/url-ver')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('ver_clientes_presupuesto')
    async urlVer(
        @Param('idGrupo', ParseIntPipe) idGrupo: number,
        @Param('idDocumento', ParseIntPipe) idDocumento: number,
    )
    {
        return await this.recursosService.urlOriginal(idGrupo, idDocumento, false);
    }

    @Get(':idGrupo/:idDocumento/url-descarga')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('descargar_imagenes')
    async urlDescarga(
        @Param('idGrupo', ParseIntPipe) idGrupo: number,
        @Param('idDocumento', ParseIntPipe) idDocumento: number,
    )
    {
        return await this.recursosService.urlOriginal(idGrupo, idDocumento, true);
    }

    // URL firmada para subir la miniatura que genera el navegador (fotos subidas antes de que existieran)
    @Post(':idGrupo/:idDocumento/url-subida-miniatura')
    @UseGuards(AuthGuard, PermisosGuard)
    @RequierePermiso('ver_clientes_presupuesto')
    async urlSubidaMiniatura(
        @Param('idGrupo', ParseIntPipe) idGrupo: number,
        @Param('idDocumento', ParseIntPipe) idDocumento: number,
    )
    {
        return await this.recursosService.urlSubidaMiniatura(idGrupo, idDocumento);
    }
}

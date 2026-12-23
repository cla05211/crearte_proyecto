import { Module } from '@nestjs/common';
import { SupabaseModule } from '../supabase/supabase.module';
import { StorageModule } from '../storage/storage.module';
import { UsuariosService } from '../usuarios/usuarios.service';
import { PermisosService } from '../permisos/permisos.service';
import { WebContenidoController } from './web-contenido.controller';
import { WebContenidoService } from './web-contenido.service';

@Module({
    imports: [SupabaseModule, StorageModule],
    controllers: [WebContenidoController],
    providers: [WebContenidoService, UsuariosService, PermisosService],
})
export class WebContenidoModule {}

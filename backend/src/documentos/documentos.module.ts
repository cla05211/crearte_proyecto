import { Module } from '@nestjs/common';
import { SupabaseModule } from '../supabase/supabase.module';
import { DocumentosController } from './documentos.controller';
import { DocumentosService } from './documentos.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { PermisosService } from '../permisos/permisos.service';
import { StorageModule } from '../storage/storage.module';
import { RecursosAdicionalesController } from './recursos-adicionales.controller';
import { RecursosAdicionalesService } from './recursos-adicionales.service';

@Module({
    imports:[SupabaseModule, StorageModule],
    controllers:[DocumentosController, RecursosAdicionalesController],
    providers:[DocumentosService, RecursosAdicionalesService, UsuariosService, PermisosService]
})
export class DocumentosModule {}

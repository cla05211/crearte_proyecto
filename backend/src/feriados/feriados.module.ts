import { Module } from '@nestjs/common';
import { FeriadosService } from './feriados.service';
import { FeriadosController } from './feriados.controller';
import { SupabaseModule } from '../supabase/supabase.module';
import { UsuariosService } from '../usuarios/usuarios.service';
import { PermisosService } from '../permisos/permisos.service';

@Module({
  imports: [SupabaseModule],
  controllers: [FeriadosController],
  providers: [FeriadosService, UsuariosService, PermisosService],
})
export class FeriadosModule {}

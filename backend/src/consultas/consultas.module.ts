import { Module } from '@nestjs/common';
import { ConsultasService } from './consultas.service';
import { ConsultasController } from './consultas.controller';
import { SupabaseModule } from '../supabase/supabase.module';
import { ReportesModule } from '../reportes/reportes.module';
import { UsuariosService } from '../usuarios/usuarios.service';
import { PermisosService } from '../permisos/permisos.service';

@Module({
  imports: [SupabaseModule, ReportesModule],
  controllers: [ConsultasController],
  providers: [ConsultasService, UsuariosService, PermisosService],
})
export class ConsultasModule {}

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SupabaseService } from './supabase/supabase.service';
import { AuthService } from './auth/auth.service';
import { SupabaseModule } from './supabase/supabase.module';
import { AuthModule } from './auth/auth.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { RolesController } from './roles/roles.controller';
import { RolesModule } from './roles/roles.module';
import { RolesService } from './roles/roles.service';
import { PermisosService } from './permisos/permisos.service';
import { PermisosModule } from './permisos/permisos.module';
import { PedidosService } from './pedidos/pedidos.service';
import { PedidosController } from './pedidos/pedidos.controller';
import { PedidosModule } from './pedidos/pedidos.module';
import { GestionPedidosService } from './gestion-pedidos/gestion-pedidos.service';
import { GestionPedidosModule } from './gestion-pedidos/gestion-pedidos.module';
import { ColegiosService } from './colegios/colegios.service';
import { ProductosPedidoService } from './productos-pedido/productos-pedido-service.service';
import { PadreResponsableService } from './padre-responsable/padre-responsable-service.service';
import { AlumnoResponsableService } from './alumno-responsable/alumno-responsable.service';
import { PagosService } from './pagos/pagos.service';
import { GruposService } from './grupos/grupos.service';
import { CuentaCorrienteService } from './cuenta-corriente/CuentaCorriente.service';
import { DocumentosService } from './documentos/documentos.service';
import { CuotasService } from './cuotas/cuotas.service';
import { ProductosService } from './productos/productos.service';
import { ProductosModule } from './productos/productos.module';
import { CuotasController } from './cuotas/cuotas.controller';
import { CuotasModule } from './cuotas/cuotas.module';
import { BeneficiosModule } from './beneficios/beneficios.module';
import { StorageService } from './storage/storage.service';
import { StorageModule } from './storage/storage.module';
import { AuditoriasModule } from './auditorias/auditorias.module';
import { AuditoriasService } from './auditorias/auditorias.service';
import { ProductosPedidoModule } from './productos-pedido/productos-pedido.module';
import { PagosModule } from './pagos/pagos.module';
import { OcrModule } from './ocr/ocr.module';
import { PadreResponsableModule } from './padre-responsable/padre-responsable.module';
import { DocumentosController } from './documentos/documentos.controller';
import { DocumentosModule } from './documentos/documentos.module';
import { MovimientosCajaService } from './movimientos-caja/movimientos-caja.service';
import { MovimientosCajaController } from './movimientos-caja/movimientos-caja.controller';
import { MovimientosCajaModule } from './movimientos-caja/movimientos-caja.module';
import { GruposController } from './grupos/grupos.controller';
import { GruposModule } from './grupos/grupos.module';
import { AgregadosGlobalesPedidoModule } from './agregados-globales-pedido/agregados-globales-pedido.module';
import { ClientesAuthModule } from './clientes-auth/clientes-auth.module';
import { ClientesPortalController } from './clientes-portal/clientes-portal.controller';
import { ClientesPortalModule } from './clientes-portal/clientes-portal.module';
import { PrendasPedidoTallesService } from './prendas-pedido-talles/prendas-pedido-talles.service';
import { PrendasPedidoTallesModule } from './prendas-pedido-talles/prendas-pedido-talles.module';
import { BeneficiosPedidoService } from './beneficios-pedido/beneficios-pedido.service';
import { BeneficiosPedidoModule } from './beneficios-pedido/beneficios-pedido.module';
import { MuestrasFisicasService } from './muestras-fisicas/muestras-fisicas.service';
import { MuestrasFisicasController } from './muestras-fisicas/muestras-fisicas.controller';
import { MuestrasFisicasModule } from './muestras-fisicas/muestras-fisicas.module';
import { ContratosModule } from './contratos/contratos.module';
import { DiseniosModule } from './disenios/disenios.module';
import { ExtrasModule } from './extras/extras.module';
import { AlumnoResponsableController } from './alumno-responsable/alumno-responsable.controller';
import { AlumnoResponsableModule } from './alumno-responsable/alumno-responsable.module';
import { EstadisticasService } from './estadisticas/estadisticas.service';
import { EstadisticasController } from './estadisticas/estadisticas.controller';
import { EstadisticasModule } from './estadisticas/estadisticas.module';
import { NovedadesService } from './novedades/novedades.service';
import { NovedadesController } from './novedades/novedades.controller';
import { NovedadesModule } from './novedades/novedades.module';
import { FeriadosModule } from './feriados/feriados.module';
import { WebContenidoModule } from './web-contenido/web-contenido.module';
import { AgregadosModule } from './agregados/agregados.module';
import { GestionEnviosPedidosService } from './gestion-envios-pedidos/gestion-envios-pedidos.service';
import { GestionEnviosPedidosModule } from './gestion-envios-pedidos/gestion-envios-pedidos.module';
import { ConsultasModule } from './consultas/consultas.module';


import { ReportesModule } from './reportes/reportes.module';

@Module({
  imports: [ConfigModule.forRoot({
      isGlobal: true,
    }), SupabaseModule, AuthModule, UsuariosModule, RolesModule, ClientesPortalModule, PermisosModule, PedidosModule, GestionPedidosModule, ProductosModule, CuotasModule, BeneficiosModule, StorageModule, AuditoriasModule, ProductosPedidoModule, PagosModule, OcrModule, PadreResponsableModule, DocumentosModule, MovimientosCajaModule, GruposModule, AgregadosGlobalesPedidoModule, ClientesAuthModule, PrendasPedidoTallesModule, BeneficiosPedidoModule, MuestrasFisicasModule, ContratosModule, DiseniosModule, ExtrasModule, AlumnoResponsableModule, EstadisticasModule, NovedadesModule, AgregadosModule, GestionEnviosPedidosModule, ConsultasModule, ReportesModule, FeriadosModule, WebContenidoModule],
  controllers: [AppController, RolesController, PedidosController, CuotasController, DocumentosController, MovimientosCajaController, GruposController, MuestrasFisicasController, EstadisticasController, NovedadesController],
  providers: [AppService, RolesService, PermisosService, PedidosService, GestionPedidosService, ColegiosService, GruposService,
     ProductosPedidoService, PadreResponsableService, AlumnoResponsableService, PagosService, CuentaCorrienteService, 
     DocumentosService, CuotasService, ProductosService,AuditoriasService, MovimientosCajaService, PrendasPedidoTallesService, BeneficiosPedidoService, MuestrasFisicasService, EstadisticasService, NovedadesService, GestionEnviosPedidosService],
})
export class AppModule {}

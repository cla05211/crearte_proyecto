import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Inject, inject } from '@angular/core';
import { UsuarioService } from '../../services/usuarios/usuario-service';
import { firstValueFrom } from 'rxjs';
import { ConfirmationService } from '../../services/confirmation/confirmation.service';
import { UsuarioResponse } from '../../services/usuarios/dto/usuarioResponse';
import { AuthService } from '../../services/Auth/auth-service';
import { UsuarioResponseConNombreRol } from '../../services/usuarios/dto/usuarioResponseNombreRol';
import { NotificationService } from '../../shared/notifications/notification.service';
import { ConsultasService } from '../../services/consultas/consultas';
import { ModificarVendedora } from '../../services/consultas/dto/ModficarVendedora.dto';

type CampoCriterio = keyof ModificarVendedora;

interface EdicionCriterios
{
  usuario: UsuarioResponseConNombreRol;
  criterios: ModificarVendedora;
}

@Component({
  selector: 'app-usuarios',
  imports: [CommonModule],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class Usuarios 
{
  usuariosService = inject(UsuarioService);
  confirmationService = inject(ConfirmationService);
  notificaciones = inject(NotificationService);
  usuarios = signal<UsuarioResponseConNombreRol[]>([]);
  empleados = signal<UsuarioResponseConNombreRol[]>([]);
  sectorSeleccionado = signal('');
  sectores = computed(() =>
    [...new Set(this.empleados().map(usuario => usuario.rol))].sort()
  );
  empleadosFiltrados = computed(() => {
    const sector = this.sectorSeleccionado();
    return sector
      ? this.empleados().filter(usuario => usuario.rol === sector)
      : this.empleados();
  });
  cargando = signal(false);
  auth = inject(AuthService);
  consultasService = inject(ConsultasService);

  // Edición de criterios de vendedora
  readonly ROL_VENDEDORA = 'Ventas';
  readonly anioActual = new Date().getFullYear();
  readonly anioSiguiente = this.anioActual + 1;
  readonly zonas: { titulo: string; prim: CampoCriterio; sec: CampoCriterio }[] = [
    { titulo: 'Zona Sur', prim: 'puede_consultas_zs_prim', sec: 'puede_consultas_zs_sec' },
    { titulo: 'Otros', prim: 'puede_consultas_otros_prim', sec: 'puede_consultas_otros_sec' },
    { titulo: 'Interior', prim: 'puede_consultas_int_prim', sec: 'puede_consultas_int_sec' },
  ];
  edicionCriterios = signal<EdicionCriterios | null>(null);
  cargandoCriterios = signal<number | null>(null); // id del usuario cuyo lápiz se está cargando
  guardandoCriterios = signal(false);

  ngOnInit(): void
  {
    this.obtenerUsuarios()
  }

  modificarAprobadoUsuario(id: number, aprobado: boolean): void
  {
    this.usuariosService.modificarAprobadoUsuario(id, aprobado).subscribe({
      next: () => {
        this.usuarios.update(lista =>
          lista.map(u => u.id === id ? { ...u, aprobado } : u)
        );
        this.empleados.update(lista =>
          lista.map(u => u.id === id ? { ...u, aprobado } : u)
        );
      },
      error: () => {
        console.log("Error");
      }
    });
  }

  obtenerUsuarios():void
  {
    this.cargando.set(true);
    this.usuariosService.traerUsuarios().subscribe({
      next: (usuarios) => {
        this.usuarios.set(usuarios);
        this.empleados.set(usuarios.filter(u => u.rol !== "Cliente" && u.id !== this.auth.usuario?.id));
        this.cargando.set(false);
      },
      error: () => {
        console.log("Error obteniendo");
        this.cargando.set(false);
      }
    });
  }
  
  async eliminarUsuario(idUsuario: number)
  {
    const confirmado = await this.confirmationService.confirm({title: 'Eliminar usuario',description: '¿Está seguro de que desea eliminar este usuario?'});

    if (!confirmado) 
    {
      return;
    }

    try 
    {
      const respuesta = await firstValueFrom(this.usuariosService.eliminarUsuario(idUsuario)) as { desactivado?: boolean } | null;

      if (respuesta?.desactivado)
      {
        // Tiene ventas, auditorías u otros registros a su nombre: se desactiva en vez de borrarse
        this.usuarios.update(lista => lista.map(u => u.id === idUsuario ? { ...u, aprobado: false } : u));
        this.empleados.update(lista => lista.map(u => u.id === idUsuario ? { ...u, aprobado: false } : u));
        this.notificaciones.warning({
          title: 'Usuario desactivado',
          description: 'Tiene registros a su nombre (ventas, pagos o auditorías), así que se desactivó en lugar de eliminarse. Ya no puede ingresar al sistema.',
        });
        return;
      }

      this.usuarios.update(lista => lista.filter(u => u.id !== idUsuario));
      this.empleados.update(lista => lista.filter(u => u.id !== idUsuario));
    }
    catch 
    {
      this.notificaciones.error({ title: 'Error', description: 'No se pudo eliminar el usuario.' });
    }
  }

  async abrirCriterios(usuario: UsuarioResponseConNombreRol)
  {
    this.cargandoCriterios.set(usuario.id);

    try
    {
      const criterios = await firstValueFrom(this.consultasService.traerCriteriosVendedora(usuario.id));
      this.edicionCriterios.set({ usuario, criterios: { ...criterios, nro_wpp: criterios.nro_wpp ?? '' } });
    }
    catch
    {
      this.notificaciones.error({ title: 'Error', description: 'No se pudieron cargar los criterios de la vendedora.' });
    }
    finally
    {
      this.cargandoCriterios.set(null);
    }
  }

  cerrarCriterios(): void
  {
    if (this.guardandoCriterios())
    {
      return;
    }
    this.edicionCriterios.set(null);
  }

  actualizarCriterio<K extends CampoCriterio>(campo: K, valor: ModificarVendedora[K]): void
  {
    this.edicionCriterios.update(edicion =>
      edicion ? { ...edicion, criterios: { ...edicion.criterios, [campo]: valor } } : edicion
    );
  }

  valorBooleano(campo: CampoCriterio): boolean
  {
    return !!this.edicionCriterios()?.criterios[campo];
  }

  maximoConsultasValido(): boolean
  {
    const maximo = this.edicionCriterios()?.criterios.maximo_consultas;
    return Number.isInteger(maximo) && (maximo as number) >= 0;
  }

  async guardarCriterios()
  {
    const edicion = this.edicionCriterios();

    if (!edicion || !this.maximoConsultasValido())
    {
      return;
    }

    const c = edicion.criterios;
    // Se arma a mano para no mandar id_vendedora ni otras columnas que vengan del select('*')
    const dto: ModificarVendedora = {
      nro_wpp: c.nro_wpp?.trim() || null,
      maximo_consultas: c.maximo_consultas,
      disponible: c.disponible,
      puede_consultas_esta_promo: c.puede_consultas_esta_promo,
      puede_consultas_promo_siguiente: c.puede_consultas_promo_siguiente,
      satelite: c.satelite,
      puede_jardin: c.puede_jardin,
      puede_mas_60: c.puede_mas_60,
      puede_consultas_zs_prim: c.puede_consultas_zs_prim,
      puede_consultas_zs_sec: c.puede_consultas_zs_sec,
      puede_consultas_otros_prim: c.puede_consultas_otros_prim,
      puede_consultas_otros_sec: c.puede_consultas_otros_sec,
      puede_consultas_int_prim: c.puede_consultas_int_prim,
      puede_consultas_int_sec: c.puede_consultas_int_sec,
    };

    this.guardandoCriterios.set(true);

    try
    {
      await firstValueFrom(this.consultasService.modificarVendedora(dto, edicion.usuario.id));
      this.notificaciones.success({ title: 'Cambios guardados', description: `Se actualizaron los criterios de ${edicion.usuario.nombre}.` });
      this.guardandoCriterios.set(false);
      this.edicionCriterios.set(null);
    }
    catch
    {
      this.guardandoCriterios.set(false);
      this.notificaciones.error({ title: 'Error', description: 'No se pudieron guardar los cambios.' });
    }
  }
}

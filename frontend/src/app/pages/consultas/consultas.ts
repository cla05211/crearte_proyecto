import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { ConsultasService } from '../../services/consultas/consultas';
import { ConsultaDTO, ConsultasDiaLaboralDTO } from '../../services/consultas/dto/dto';
import { NIVELES } from '../../utils/opciones-colegio';
import { linkWhatsappCliente } from '../../utils/telefono';
import { ConsultasTabs } from './consultas-tabs/consultas-tabs';
import { PermisosService } from '../../services/permisos/permisos';
import { ConfirmationService } from '../../services/confirmation/confirmation.service';
import { NotificationService } from '../../shared/notifications/notification.service';

const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

@Component({
  selector: 'app-consultas',
  imports: [DatePipe, NgTemplateOutlet, ConsultasTabs],
  templateUrl: './consultas.html',
  styleUrl: './consultas.css',
})
export class Consultas
{
  private readonly consultasService = inject(ConsultasService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly notificaciones = inject(NotificationService);

  // Eliminar consultas: solo supervisión (mismo permiso que "Por asignar")
  readonly puedeEliminar = inject(PermisosService).tienePermiso('asignar_consultas');

  readonly diasLaborales = signal<ConsultasDiaLaboralDTO[]>([]);
  readonly resultados = signal<ConsultaDTO[]>([]);
  readonly busquedaInput = signal('');
  readonly busqueda = signal('');           // la búsqueda ya "asentada" (después del debounce)
  readonly cargando = signal(true);
  readonly error = signal('');

  private readonly busquedaCambiada$ = new Subject<string>();

  // Si hay algo buscado se muestran los resultados; si no, las de hoy
  readonly buscando = computed(() => this.busqueda().length > 0);
  readonly cantidad = computed(() =>
    this.buscando()
      ? this.resultados().length
      : this.diasLaborales().reduce((total, dia) => total + dia.consultas.length, 0)
  );

  constructor()
  {
    this.cargarHoy();

    // Busca 400 ms después de que dejan de escribir, y cancela la búsqueda anterior si siguen escribiendo
    this.busquedaCambiada$
      .pipe(
        debounceTime(400),
        distinctUntilChanged(),
        switchMap((texto) =>
        {
          this.busqueda.set(texto);
          this.error.set('');

          if (!texto)
          {
            this.cargando.set(false);
            return of([] as ConsultaDTO[]);
          }

          this.cargando.set(true);
          return this.consultasService.buscarConsultas(texto).pipe(
            catchError((err) =>
            {
              this.error.set(err?.error?.message ?? 'No se pudo hacer la búsqueda.');
              return of([] as ConsultaDTO[]);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((resultados) =>
      {
        this.resultados.set(resultados);
        this.cargando.set(false);
      });
  }

  private cargarHoy()
  {
    this.cargando.set(true);
    this.consultasService.traerConsultasDiasLaborales()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dias) =>
        {
          this.diasLaborales.set(dias);
          this.cargando.set(false);
        },
        error: (err) =>
        {
          this.error.set(err?.error?.message ?? 'No se pudieron cargar las consultas.');
          this.cargando.set(false);
        },
      });
  }

  actualizarBusqueda(valor: string)
  {
    this.busquedaInput.set(valor);
    this.busquedaCambiada$.next(valor.trim());
  }

  limpiarBusqueda()
  {
    this.actualizarBusqueda('');
  }

  tituloDiaLaboral(dia: string, indice: number): string
  {
    const [anio, mes, diaMes] = dia.split('-').map(Number);
    const fecha = new Date(anio, mes - 1, diaMes);
    const texto = `${DIAS_SEMANA[fecha.getDay()]} ${diaMes}/${mes}`;
    return indice === 0 ? `${texto} · en curso` : texto;
  }

  async eliminarConsulta(consulta: ConsultaDTO): Promise<void>
  {
    const confirmado = await this.confirmationService.confirm({
      title: 'Eliminar consulta',
      description: `¿Está seguro de que desea eliminar la consulta #${consulta.id} (${consulta.nombre}, ${consulta.colegio})? No se puede deshacer.`,
    });

    if (!confirmado) return;

    this.consultasService.eliminarConsulta(consulta.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () =>
        {
          this.notificaciones.success({ title: 'Consulta eliminada', description: `La consulta #${consulta.id} se eliminó correctamente.` });
          // Se saca de la lista que se esté viendo (búsqueda o días laborales) sin recargar
          this.resultados.update((lista) => lista.filter((c) => c.id !== consulta.id));
          this.diasLaborales.update((dias) =>
            dias.map((dia) => ({ ...dia, consultas: dia.consultas.filter((c) => c.id !== consulta.id) })));
        },
        error: () =>
        {
          this.notificaciones.error({ title: 'Error', description: 'No se pudo eliminar la consulta.' });
        },
      });
  }

  nivelTexto(nivel: string): string
  {
    return NIVELES.find((n) => n.value === nivel)?.label ?? nivel;
  }

  linkWhatsapp(numero: string): string
  {
    return linkWhatsappCliente(numero);
  }
}

import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConsultasService } from '../../../services/consultas/consultas';
import { ConsultaPorAsignarDTO, PorAsignarDTO } from '../../../services/consultas/dto/dto';
import { NotificationService } from '../../../shared/notifications/notification.service';
import { NIVELES } from '../../../utils/opciones-colegio';
import { linkWhatsappCliente } from '../../../utils/telefono';
import { ConsultasTabs } from '../consultas-tabs/consultas-tabs';
import { ConfirmationService } from '../../../services/confirmation/confirmation.service';

// Consultas sin vendedora (sin cupo o fuera del horario hábil) para que supervisión las asigne.
// Al elegir una vendedora en el selector se asigna en el momento y la consulta sale de la lista.
@Component({
  selector: 'app-por-asignar',
  imports: [DatePipe, ConsultasTabs],
  templateUrl: './por-asignar.html',
  styleUrls: ['../consultas.css', './por-asignar.css'],
})
export class PorAsignar
{
  private readonly consultasService = inject(ConsultasService);
  private readonly notificaciones = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirmationService = inject(ConfirmationService);

  readonly datos = signal<PorAsignarDTO | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  // Consulta que se está asignando (deshabilita los selectores mientras tanto)
  readonly asignando = signal<number | null>(null);

  readonly consultas = computed(() => this.datos()?.consultas ?? []);
  private readonly nombres = computed(() =>
    new Map((this.datos()?.vendedoras ?? []).map((v) => [v.id_vendedora, v.nombre])));

  constructor()
  {
    this.cargar();
  }

  private cargar()
  {
    this.consultasService.traerPorAsignar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (datos) =>
        {
          this.datos.set(datos);
          this.error.set('');
          this.cargando.set(false);
          this.asignando.set(null);
        },
        error: (err) =>
        {
          this.error.set(err?.error?.message ?? 'No se pudieron cargar las consultas por asignar.');
          this.cargando.set(false);
          this.asignando.set(null);
        },
      });
  }

  asignar(consulta: ConsultaPorAsignarDTO, valor: string, select: HTMLSelectElement)
  {
    const idVendedora = Number(valor);
    if (!idVendedora)
    {
      return;
    }

    this.asignando.set(consulta.id);
    this.consultasService.asignarConsulta(consulta.id, idVendedora)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () =>
        {
          this.notificaciones.success({
            title: 'Consulta asignada',
            description: `La consulta #${consulta.id} quedó asignada a ${this.nombreVendedora(idVendedora)}.`,
          });
          // Se recarga todo: cambian los cupos y las opciones de las demás consultas
          this.cargar();
        },
        error: (err) =>
        {
          select.value = '';
          this.notificaciones.error({
            title: 'No se pudo asignar',
            description: err?.error?.message ?? 'Intentá nuevamente.',
          });
          this.cargar();
        },
      });
  }

  async eliminarConsulta(consulta: ConsultaPorAsignarDTO): Promise<void>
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
          // No tenía vendedora, así que los cupos no cambian: alcanza con sacarla de la lista
          this.datos.update((datos) => datos ? { ...datos, consultas: datos.consultas.filter((c) => c.id !== consulta.id) } : datos);
        },
        error: () =>
        {
          this.notificaciones.error({ title: 'Error', description: 'No se pudo eliminar la consulta.' });
        },
      });
  }

  opcionesQueCumplen(consulta: ConsultaPorAsignarDTO)
  {
    return consulta.opciones.filter((o) => o.cumple_criterios);
  }

  opcionesQueNoCumplen(consulta: ConsultaPorAsignarDTO)
  {
    return consulta.opciones.filter((o) => !o.cumple_criterios);
  }

  nombreVendedora(id: number): string
  {
    return this.nombres().get(id) ?? `Vendedora ${id}`;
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

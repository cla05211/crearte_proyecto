import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FeriadosService } from '../../../services/feriados/feriados';
import { NotificationService } from '../../../shared/notifications/notification.service';
import { ConfirmationService } from '../../../services/confirmation/confirmation.service';
import { ConsultasTabs } from '../consultas-tabs/consultas-tabs';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

interface DiaCalendario
{
  fecha: string;        // "YYYY-MM-DD"
  numero: number;
  finDeSemana: boolean;
  feriado: boolean;
  pasado: boolean;
  hoy: boolean;
}

// Hoy en Argentina, "YYYY-MM-DD"
const hoyArgentina = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());

const aFecha = (anio: number, mes: number, dia: number) =>
  `${anio}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

// Calendario de días no hábiles. Clic en un día de semana lo marca como no hábil (o lo vuelve a hábil).
// Las consultas que entran un día marcado quedan sin vendedora, como fuera de horario.
@Component({
  selector: 'app-feriados',
  imports: [ConsultasTabs],
  templateUrl: './feriados.html',
  styleUrls: ['../consultas.css', './feriados.css'],
})
export class Feriados
{
  private readonly feriadosService = inject(FeriadosService);
  private readonly notificaciones = inject(NotificationService);
  private readonly confirmacion = inject(ConfirmationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly diasSemana = DIAS_SEMANA;
  private readonly hoy = hoyArgentina();

  readonly anio = signal(Number(this.hoy.slice(0, 4)));
  readonly mes = signal(Number(this.hoy.slice(5, 7)) - 1);   // 0 = enero

  // Feriados del año que se está mirando
  readonly feriados = signal<Set<string>>(new Set());
  private anioCargado: number | null = null;

  readonly cargando = signal(true);
  readonly error = signal('');
  readonly cambiando = signal<string | null>(null);   // fecha que se está guardando
  readonly importando = signal(false);

  readonly tituloMes = computed(() => `${MESES[this.mes()]} ${this.anio()}`);
  readonly cantidadAnio = computed(() => this.feriados().size);

  // Semanas del mes (lunes a domingo); los huecos antes del día 1 y después del último son null
  readonly semanas = computed<(DiaCalendario | null)[][]>(() =>
  {
    const anio = this.anio();
    const mes = this.mes();
    const feriados = this.feriados();

    const diasDelMes = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
    const huecosInicio = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7;   // lunes = 0

    const celdas: (DiaCalendario | null)[] = Array(huecosInicio).fill(null);

    for (let dia = 1; dia <= diasDelMes; dia++)
    {
      const fecha = aFecha(anio, mes, dia);
      const diaSemana = new Date(Date.UTC(anio, mes, dia)).getUTCDay();
      celdas.push({
        fecha,
        numero: dia,
        finDeSemana: diaSemana === 0 || diaSemana === 6,
        feriado: feriados.has(fecha),
        pasado: fecha < this.hoy,
        hoy: fecha === this.hoy,
      });
    }

    while (celdas.length % 7 !== 0)
    {
      celdas.push(null);
    }

    const semanas: (DiaCalendario | null)[][] = [];
    for (let i = 0; i < celdas.length; i += 7)
    {
      semanas.push(celdas.slice(i, i + 7));
    }
    return semanas;
  });

  constructor()
  {
    this.cargarAnio(this.anio());
  }

  private cargarAnio(anio: number)
  {
    this.cargando.set(true);
    this.feriadosService.traerFeriados(anio)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (datos) =>
        {
          // Si mientras tanto se cambió de año, esta respuesta ya no sirve
          if (datos.anio !== this.anio())
          {
            return;
          }
          this.feriados.set(new Set(datos.fechas));
          this.anioCargado = datos.anio;
          this.error.set('');
          this.cargando.set(false);
        },
        error: (err) =>
        {
          this.error.set(err?.error?.message ?? 'No se pudieron cargar los feriados.');
          this.cargando.set(false);
        },
      });
  }

  cambiarMes(delta: number)
  {
    let mes = this.mes() + delta;
    let anio = this.anio();

    if (mes < 0) { mes = 11; anio--; }
    if (mes > 11) { mes = 0; anio++; }

    this.mes.set(mes);
    this.anio.set(anio);

    if (anio !== this.anioCargado)
    {
      this.feriados.set(new Set());
      this.cargarAnio(anio);
    }
  }

  irAHoy()
  {
    const anio = Number(this.hoy.slice(0, 4));
    this.mes.set(Number(this.hoy.slice(5, 7)) - 1);
    this.anio.set(anio);
    if (anio !== this.anioCargado)
    {
      this.cargarAnio(anio);
    }
  }

  puedeCambiar(dia: DiaCalendario): boolean
  {
    return !dia.finDeSemana && !dia.pasado && !this.cargando() && this.cambiando() === null;
  }

  etiquetaDia(dia: DiaCalendario): string
  {
    const estado = dia.finDeSemana ? 'fin de semana' : dia.feriado ? 'no hábil' : 'hábil';
    const accion = this.puedeCambiar(dia) ? (dia.feriado ? '. Marcar como hábil' : '. Marcar como no hábil') : '';
    return `${dia.numero} de ${MESES[this.mes()].toLowerCase()}: ${estado}${accion}`;
  }

  cambiarDia(dia: DiaCalendario)
  {
    if (!this.puedeCambiar(dia))
    {
      return;
    }

    this.cambiando.set(dia.fecha);
    this.feriadosService.cambiarDia(dia.fecha)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultado) =>
        {
          this.feriados.update((actual) =>
          {
            const nuevo = new Set(actual);
            if (resultado.feriado) { nuevo.add(resultado.fecha); } else { nuevo.delete(resultado.fecha); }
            return nuevo;
          });
          this.cambiando.set(null);
        },
        error: (err) =>
        {
          this.notificaciones.error({
            title: 'No se pudo cambiar el día',
            description: err?.error?.message ?? 'Probá de nuevo en unos minutos.',
          });
          this.cambiando.set(null);
        },
      });
  }

  async importar()
  {
    const anio = this.anio();

    // Si ya hay días cargados, avisar: los feriados oficiales que se hayan sacado a mano vuelven a aparecer
    if (this.cantidadAnio() > 0)
    {
      const confirmado = await this.confirmacion.confirm({
        title: `Ya hay días cargados en ${anio}`,
        description: 'Se van a agregar los feriados oficiales que falten. Si sacaste algún feriado oficial porque ese día se trabaja, va a volver a quedar como no hábil.',
      });
      if (!confirmado)
      {
        return;
      }
    }

    this.importando.set(true);
    this.feriadosService.importarOficiales(anio)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultado) =>
        {
          this.notificaciones.success({
            title: 'Feriados importados',
            description: resultado.agregados
              ? `Se agregaron ${resultado.agregados} feriados de ${resultado.anio}.`
              : `Los feriados oficiales de ${resultado.anio} ya estaban cargados.`,
          });
          this.importando.set(false);
          this.cargarAnio(anio);
        },
        error: (err) =>
        {
          this.notificaciones.error({
            title: 'No se pudieron importar los feriados',
            description: err?.error?.message ?? 'Probá de nuevo en unos minutos.',
          });
          this.importando.set(false);
        },
      });
  }
}

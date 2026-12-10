import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Estadisticas as EstadisticasService } from '../../../services/estadisticas/estadisticas';
import { AnioEstadisticas } from '../../../services/estadisticas/anio-estadisticas';
import { NotificationService } from '../../../shared/notifications/notification.service';
import {
  ConsultasPorLocalidadDTO,
  ConsultasPorProvinciaDTO,
  EstadisticasConsultasDTO,
  SerieMensualDTO,
} from '../../../services/estadisticas/dto/estadisticasConsultas.dto';

// Fila de una tabla mensual (12 meses + total del año)
interface FilaMensual extends SerieMensualDTO
{
  etiqueta: string;
  tipo?: 'provincia' | 'localidad'; // solo en el desglose del interior
}

interface Barra
{
  etiqueta: string;
  cantidad: number;
  porcentaje: number; // alto/ancho de la barra relativo al máximo (0 a 100)
}

type Zona = 'zona_sur' | 'interior' | 'otros';
type FiltroNivel = 'todos' | 'primaria' | 'secundaria';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const NOMBRE_NIVEL: Record<string, string> = {
  jardin: 'Jardín',
  primaria: 'Primaria',
  secundaria: 'Secundaria',
};

const ZONAS: { valor: Zona; nombre: string }[] = [
  { valor: 'zona_sur', nombre: 'Zona sur' },
  { valor: 'interior', nombre: 'Interior' },
  { valor: 'otros', nombre: 'Otros' },
];

// Palabras que quedan en minúscula al poner mayúsculas a una localidad ("Lomas de Zamora")
const PALABRAS_EN_MINUSCULA = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e']);

@Component({
  selector: 'app-estadisticas-consultas',
  imports: [NgTemplateOutlet],
  templateUrl: './consultas.html',
  styleUrls: ['../estadisticas-compartido.css', './consultas.css'],
})
export class Consultas
{
  private readonly estadisticasService = inject(EstadisticasService);
  private readonly notificaciones = inject(NotificationService);

  private readonly anioEstadisticas = inject(AnioEstadisticas);
  readonly anio = this.anioEstadisticas.anio;

  // Cada vez que cambia el año del selector se vuelven a pedir los datos
  private readonly recargarAlCambiarAnio = effect(() => {
    this.anio();
    untracked(() => this.traerEstadisticas());
  });

  readonly datos = signal<EstadisticasConsultasDTO | null>(null);
  readonly cargando = signal(false);
  readonly generandoExcel = signal(false);

  readonly meses = MESES;
  readonly zonas = ZONAS;

  //--- Cantidad: total por mes y del año ---

  readonly totalAnio = computed(() => this.datos()?.total.total ?? 0);
  readonly totalesPorMes = computed(() => this.datos()?.total ?? this.serieVacia());

  readonly consultasPorMes = computed<Barra[]>(() =>
    this.armarBarras(MESES.map((mes, i) => ({ etiqueta: mes, cantidad: this.totalesPorMes().meses[i] }))),
  );

  //--- Cantidad: por vendedora (el back ya las manda ordenadas, la que más recibió arriba) ---

  readonly porVendedora = computed<FilaMensual[]>(() =>
    (this.datos()?.por_vendedora ?? []).map((v) => ({ etiqueta: v.vendedora, meses: v.meses, total: v.total })),
  );

  // Consultas que entraron cuando ninguna vendedora estaba disponible
  readonly sinVendedora = computed(() =>
    this.datos()?.por_vendedora.find((v) => v.id_vendedora === null)?.total ?? 0,
  );

  //--- Desglose a) por nivel ---

  readonly porNivel = computed<FilaMensual[]>(() =>
    (this.datos()?.por_nivel ?? []).map((n) => ({ etiqueta: NOMBRE_NIVEL[n.nivel], meses: n.meses, total: n.total })),
  );

  readonly porNivelBarras = computed<Barra[]>(() =>
    this.armarBarras(this.porNivel().map((n) => ({ etiqueta: n.etiqueta, cantidad: n.total }))),
  );

  //--- Desglose b) por año de egreso ---

  readonly porPromo = computed<FilaMensual[]>(() =>
    (this.datos()?.por_promo ?? []).map((p) => ({
      etiqueta: p.promo ? `Promo ${p.promo}` : 'Sin promo',
      meses: p.meses,
      total: p.total,
    })),
  );

  //--- Desglose a.a, a.b, a.c) por zona (solo primaria y secundaria) ---

  readonly zona = signal<Zona>('zona_sur');
  readonly nivelZona = signal<FiltroNivel>('todos');

  readonly nombreZona = computed(() => ZONAS.find((z) => z.valor === this.zona())?.nombre ?? '');

  private readonly datosZona = computed(() => this.datos()?.por_zona.find((z) => z.zona === this.zona()));

  // Primaria y secundaria de la zona elegida, mes a mes
  readonly resumenZona = computed<FilaMensual[]>(() =>
    (this.datosZona()?.niveles ?? []).map((n) => ({ etiqueta: NOMBRE_NIVEL[n.nivel], meses: n.meses, total: n.total })),
  );

  readonly totalZona = computed(() => this.sumarSeries(this.resumenZona()));

  // Interior: provincia y debajo sus localidades. Zona sur y otros: solo localidades
  // (en "otros" se juntan las de Buenos Aires y CABA).
  readonly desgloseZona = computed<FilaMensual[]>(() =>
  {
    const nivel = this.nivelZona();
    const niveles = (this.datosZona()?.niveles ?? []).filter((n) => nivel === 'todos' || n.nivel === nivel);
    const provincias = this.juntarProvincias(niveles.flatMap((n) => n.provincias));

    if (this.zona() === 'interior')
    {
      return provincias.flatMap((p) => [
        { etiqueta: p.provincia, meses: p.meses, total: p.total, tipo: 'provincia' as const },
        ...p.localidades.map((l) => ({
          etiqueta: this.capitalizar(l.localidad),
          meses: l.meses,
          total: l.total,
          tipo: 'localidad' as const,
        })),
      ]);
    }

    return this.juntarLocalidades(provincias.flatMap((p) => p.localidades))
      .map((l) => ({ etiqueta: this.capitalizar(l.localidad), meses: l.meses, total: l.total }));
  });


  traerEstadisticas(): void
  {
    this.cargando.set(true);
    this.estadisticasService.obtenerEstadisticasConsultas(this.anio()).subscribe({
      next: (datos) => {
        this.datos.set(datos);
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.notificaciones.error({
          title: 'No se pudieron cargar las estadísticas',
          description: 'Intentá nuevamente en unos minutos.',
        });
      },
    });
  }

  descargarExcel(): void
  {
    if (this.generandoExcel()) return;

    const anio = this.anio();
    this.generandoExcel.set(true);
    this.estadisticasService.descargarExcelConsultas(anio).subscribe({
      next: (blob) => {
        this.descargarArchivo(blob, `Estadisticas consultas ${anio}.xlsx`);
        this.generandoExcel.set(false);
      },
      error: () => {
        this.generandoExcel.set(false);
        this.notificaciones.error({
          title: 'Error al generar excel',
          description: 'No se pudo generar el archivo de excel.',
        });
      },
    });
  }

  // Igual que en movimientos de caja: blob -> URL temporal -> <a download>
  private descargarArchivo(blob: Blob, nombreArchivo: string): void
  {
    const url = window.URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.click();
    window.URL.revokeObjectURL(url);
  }

  cambiarZona(zona: Zona): void
  {
    this.zona.set(zona);
  }

  cambiarNivelZona(nivel: FiltroNivel): void
  {
    this.nivelZona.set(nivel);
  }

  // Las localidades llegan en minúscula y sin tildes: "lomas de zamora" -> "Lomas de Zamora"
  private capitalizar(texto: string): string
  {
    return texto
      .split(' ')
      .filter(Boolean)
      .map((palabra, i) =>
        i > 0 && PALABRAS_EN_MINUSCULA.has(palabra) ? palabra : palabra.charAt(0).toUpperCase() + palabra.slice(1),
      )
      .join(' ');
  }

  // Con "Primaria y secundaria" la misma provincia viene una vez por nivel: se suman
  private juntarProvincias(provincias: ConsultasPorProvinciaDTO[]): ConsultasPorProvinciaDTO[]
  {
    const porNombre = new Map<string, ConsultasPorProvinciaDTO[]>();
    for (const provincia of provincias)
    {
      porNombre.set(provincia.provincia, [...(porNombre.get(provincia.provincia) ?? []), provincia]);
    }

    return [...porNombre.entries()]
      .map(([provincia, grupo]) => ({
        provincia,
        ...this.sumarSeries(grupo),
        localidades: this.juntarLocalidades(grupo.flatMap((p) => p.localidades)),
      }))
      .sort((a, b) => b.total - a.total || a.provincia.localeCompare(b.provincia, 'es'));
  }

  private juntarLocalidades(localidades: ConsultasPorLocalidadDTO[]): ConsultasPorLocalidadDTO[]
  {
    const porNombre = new Map<string, ConsultasPorLocalidadDTO[]>();
    for (const localidad of localidades)
    {
      porNombre.set(localidad.localidad, [...(porNombre.get(localidad.localidad) ?? []), localidad]);
    }

    return [...porNombre.entries()]
      .map(([localidad, grupo]) => ({ localidad, ...this.sumarSeries(grupo) }))
      .sort((a, b) => b.total - a.total || a.localidad.localeCompare(b.localidad, 'es'));
  }

  private sumarSeries(series: SerieMensualDTO[]): SerieMensualDTO
  {
    const meses = this.serieVacia().meses;
    for (const serie of series)
    {
      serie.meses.forEach((cantidad, i) => (meses[i] += cantidad));
    }
    return { meses, total: meses.reduce((a, b) => a + b, 0) };
  }

  private serieVacia(): SerieMensualDTO
  {
    return { meses: new Array(12).fill(0), total: 0 };
  }

  private armarBarras(filas: { etiqueta: string; cantidad: number }[]): Barra[]
  {
    const maximo = Math.max(1, ...filas.map((f) => f.cantidad));
    return filas.map((f) => ({ ...f, porcentaje: (f.cantidad / maximo) * 100 }));
  }
}

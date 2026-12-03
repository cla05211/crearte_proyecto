import { Component, computed, DestroyRef, ElementRef, inject, OnInit, signal, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, Observable, of, Subject, throwError } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap } from 'rxjs/operators';
import { CrearPedidoDTO } from '../../services/gestionPedidos/dto/crearPedidoPost.dto';
import { PedidoResponseVentas } from '../../services/gestionPedidos/dto/PedidoResponseVentas.dto';
import { GestionPedidosService } from '../../services/gestionPedidos/gestion-pedidos-service';
import { ProductoConPrecioResponseDTO } from '../../services/productos/dto/ProductoConPrecioResponse';
import { AgregadoDBDTO } from '../../services/productos/dto/agregadoDB.dto';
import { ProductosService } from '../../services/productos/productos-service';
import { Usuario } from '../../../interfaces/usuario';
import { BuscadorSelect } from '../../shared/buscador-select/buscador-select';
import { faL } from '@fortawesome/free-solid-svg-icons';
import { NotificationService } from '../../shared/notifications/notification.service';
import { DocumentoDTO } from '../../services/gestionPedidos/dto/documento.dto';
import { PagoDTO } from '../../services/gestionPedidos/dto/pago.dto';
import { StorageService } from '../../services/storage/storage-service';
import { BeneficioResponseDTO } from '../../services/gestionPedidos/dto/BeneficioResponse.dto';
import { BeneficioPedidoPostDTO, cantidadSinCargo, formatearBeneficios } from '../../services/gestionPedidos/dto/BeneficioPedido.dto';
import { ProductosPedidoService } from '../../services/productosPedidos/productos-pedido-service';
import { ProductoPedidoDTO } from '../../services/productosPedidos/dto/ProductoPedido.dto';
import { ModificarPlanPedidoDTO } from '../../services/gestionPedidos/dto/modficaciones/ModificarPlanPedido';
import { CuotasService } from '../../services/cuotas/cuotas-service';
import { CuotaResponseDTO } from '../../services/cuotas/dto/CuotaResponseDTO';
import { CrearCuotasDTO } from '../../services/cuotas/dto/crearCuotas.dto';
import { PagosService } from '../../services/pagos/pagos-service';
import { PagoResponseDTO } from '../../services/pagos/dto/pagoResponse.dto';
import { PagoComprobanteDatosDTO } from '../../services/pagos/dto/pagoComprobanteDatos.dto';
import { telefonoValido } from '../../utils/telefono';
import { aplicarPrecioManual, clavePlan, descuentoHermanos, etiquetaPlan, parteAgregadoGlobal, parteAgregadosPorPago, PlanCuotas, planDesdeClave, planesConActual, preciosConAgregados } from '../../services/cuotas/plan-cuotas';
import { AgregadoProductoPedidoDTO } from '../../services/productosPedidos/dto/AgregadoProductoPedido.dto';

interface ProductoCarrito {
  idProducto: number;
  nombre: string;
  descripcion: string;
  cantidad: number;
  cuotas: number;
  conSenia: boolean;
  valorSenia: number;
  valorCuota: number;
  agregados: number[];
  // id del agregado -> precio cobrado (total por prenda)
  preciosAgregados: Record<number, number>;
  // Cuota por unidad SIN agregados cargada a mano. null = precio de lista
  precioManual: number | null;
}

interface BeneficioSeleccionado {
  id_beneficio: number;
  beneficio: string;
  cantidad: number;
  id_producto: number | null;
}

interface PaginaVentas {
  ventas: PedidoResponseVentas[];
  pagina: number;
  hayMasPaginas: boolean;
}

interface ComprobanteVerificado {
  datos: PagoComprobanteDatosDTO | null;
  verificando: boolean;
  error: string;
  entidadPago: string;
  requiereIngresoManual: boolean;
  manualNroTransferencia: string;
  manualMonto: number | null;
  manualBanco: string;
  entidadPagoPersonalizada: boolean;
}

@Component({
  selector: 'app-ventas',
  imports: [FormsModule, CurrencyPipe, DatePipe, BuscadorSelect],
  templateUrl: './ventas.html',
  styleUrl: './ventas.css',
})
export class Ventas implements OnInit {
  private readonly gestionPedidosService = inject(GestionPedidosService);
  private readonly productosService = inject(ProductosService);
  private readonly notificaciones = inject(NotificationService);
  private readonly storageService = inject(StorageService);
  private readonly cuotasService = inject(CuotasService);
  private readonly productosPedidosService = inject(ProductosPedidoService);
  private readonly pagosService = inject(PagosService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('archivoSeniaInput') private archivoSeniaInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('recursosAdicionalesInput') private recursosAdicionalesInputRef?: ElementRef<HTMLInputElement>;

  archivosSenia: File[] = [];
  archivosRecursosAdicionales: File[] = [];

  readonly comprobantesSenia = signal<ComprobanteVerificado[]>([]);

  //Opciones
  orientaciones = ["Sociales", "Naturales", "Arte", "Economía", "Técnica", "Teatro", "Educación física",
    "Administración de empresas", "Turismo", "Electromecánica", "Maestro mayor de obras", "Comunicación", 
    "Industrial", "Informática", "Contabilidad", "Humanidades", "Mecánica", "Química", "Lenguas extranjeras", 
    "Idiomas", "Audiovisual", "Agro", "Programación", "Música", "Literatura", "Educación social", "Artística", 
    "Humanístico", "Pedagogía", "Bachiller", "-"];
  turnos = ["Mañana", "Tarde", "Noche", "Doble", "Vespertino"];
  provincias = ["Buenos Aires","Catamarca","Chaco","Chubut","Córdoba","Corrientes","Entre Ríos",
    "Formosa","Jujuy","La Pampa","La Rioja","Mendoza","Misiones","Neuquén","Río Negro","Salta",
    "San Juan","San Luis","Santa Cruz","Santa Fe","Santiago del Estero","Tierra del Fuego","Tucumán",
    "Ciudad Autónoma de Buenos Aires"];  
  niveles = ["Secundaria", "Primaria", "Jardin"];
  entidadesPago = ["Mercado Pago", "NaranjaX", "Cuenta DNI", "Galicia", "BNA", "Uala","Santander","Macro", "Otra"];
  bancosComprobante = ["COMAFI", "Santander"];

  readonly TAMANIO_PAGINA = 10;
  readonly paginasPorPromo = signal<Record<number, PaginaVentas>>({});
  readonly cargandoPorPromo = signal<Record<number, boolean>>({});
  private readonly solicitudPaginaPorPromo = new Map<number, Subject<number>>();
  private readonly busquedaCambiada$ = new Subject<string>();

  readonly productosDisponibles = signal<ProductoConPrecioResponseDTO[]>([]);
  readonly agregadosDisponibles = signal<AgregadoDBDTO[]>([]);
  readonly beneficiosDisponibles = signal<BeneficioResponseDTO[]>([]);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly vistaFormulario = signal(false);
  readonly paso = signal(1);
  readonly carrito = signal<ProductoCarrito[]>([]);
  readonly beneficiosSeleccionados = signal<BeneficioSeleccionado[]>([]);
  readonly productoCalculado = signal<ProductoCarrito | null>(null);
  readonly ventasExpandidas = signal<number[]>([]);
  readonly detalleProductosVenta = signal<PedidoResponseVentas | null>(null);
  // Planes activos del catálogo (cuotas + si lleva seña)
  planesDisponibles = signal<PlanCuotas[]>([]);

  readonly anioActual = new Date().getFullYear();
  readonly promoSeleccionada = signal(this.anioActual);
  readonly busqueda = signal('');
  readonly busquedaInput = signal('');
  banderaSeleccionada = false;

  colegio = this.crearColegio();
  grupo = this.crearGrupo();
  alumnosResponsables = [this.crearAlumno(), this.crearAlumno()];
  padresResponsables = [this.crearPadre(), this.crearPadre(), this.crearPadre()];
  productoEnEdicion = this.crearProductoEnEdicion();
  beneficioEnEdicion = this.crearBeneficioEnEdicion();
  detallePedido = this.crearDetallePedido();
  readonly hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
  pago = this.crearPago();
  cuotasPedido: CuotaResponseDTO[] = [];

  //Para editar
  editando = signal<boolean>(false);

  //Edición de beneficio
  readonly edicionBeneficio = signal<PedidoResponseVentas | null>(null);
  readonly beneficiosSeleccionadosEdicion = signal<BeneficioSeleccionado[]>([]);
  readonly guardandoBeneficio = signal(false);
  beneficioEnEdicionForm = this.crearBeneficioEnEdicion();

  //Edición de plan (productos y cuotas)
  readonly edicionPlan = signal<PedidoResponseVentas | null>(null);
  readonly carritoEdicionPlan = signal<ProductoCarrito[]>([]);
  readonly cuotasPlanSeleccionadas = signal<number>(0);
  readonly conSeniaPlanSeleccionada = signal(false);
  readonly clavePlanSeleccionada = computed(() =>
    clavePlan({ cuotas: this.cuotasPlanSeleccionadas(), conSenia: this.conSeniaPlanSeleccionada() }));
  // Plan que tenía el pedido al abrir la edición: se ofrece aunque esté desactivado en el catálogo
  private readonly planOriginalEdicion = signal<PlanCuotas | null>(null);
  readonly planesEdicion = computed(() => planesConActual(this.planesDisponibles(), this.planOriginalEdicion()));
  readonly productoCalculadoPlan = signal<ProductoCarrito | null>(null);
  readonly guardandoPlan = signal(false);
  readonly indiceEdicionProductoPlan = signal<number | null>(null);

  // Contadores para ignorar respuestas de precio viejas (llegan desordenadas si se cambian opciones rápido)
  private solicitudCalculoAlta = 0;
  private solicitudRecalculoAlta = 0;
  private solicitudCalculoPlan = 0;
  private solicitudRecalculoPlan = 0;
  productoEnEdicionPlan = this.crearProductoEnEdicionPlan();
  banderaSeleccionadaPlan = false;

  readonly datosPromoActual = computed<PaginaVentas>(
    () => this.paginasPorPromo()[this.promoSeleccionada()] ?? { ventas: [], pagina: 0, hayMasPaginas: false },
  );

  readonly cargandoPromoActual = computed(
    () => this.cargandoPorPromo()[this.promoSeleccionada()] ?? false,
  );

  readonly productosParaElegir = computed(() => {
    const vistos = new Set<number>();
    return this.productosDisponibles().filter((producto) => {
      if (vistos.has(producto.id_producto)) return false;
      vistos.add(producto.id_producto);
      return true;
    });
  });

  readonly agregadosIndividuales = computed(() =>
    this.agregadosDisponibles().filter((agregado) => agregado.individual),
  );

  readonly bandera = computed(() =>
    this.agregadosDisponibles().find((agregado) => !agregado.individual) ?? null,
  );

  ngOnInit(): void {
    this.inicializarPipelineVentas(this.anioActual);
    this.inicializarPipelineVentas(this.anioActual + 1);
    this.inicializarBusquedaConDebounce();
    this.recargarVentasDesdeInicio();
    this.obtenerProductos();
    this.obtenerAgregados();
    this.obtenerNroCuotasDispoinibles();
    this.obtenerBeneficios();
  }

  private inicializarPipelineVentas(promo: number): void {
    const solicitudes$ = new Subject<number>();
    this.solicitudPaginaPorPromo.set(promo, solicitudes$);

    solicitudes$
      .pipe(
        switchMap((pagina) => {
          this.cargandoPorPromo.update((actual) => ({ ...actual, [promo]: true }));
          const desde = pagina * this.TAMANIO_PAGINA;
          const hasta = desde + this.TAMANIO_PAGINA - 1;
          const busqueda = this.busqueda().trim() || undefined;

          return this.gestionPedidosService.obtenerPedidos(desde, hasta, busqueda, promo).pipe(
            map((ventas) => ({ pagina, ventas })),
            catchError(() => {
              this.cargandoPorPromo.update((actual) => ({ ...actual, [promo]: false }));
              this.error.set('No se pudieron cargar las ventas.');
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((resultado) => {
        if (!resultado) return;
        const { pagina, ventas } = resultado;
        this.paginasPorPromo.update((actual) => {
          if (ventas.length === 0 && pagina > 0) {
            const anterior = actual[promo];
            return anterior ? { ...actual, [promo]: { ...anterior, hayMasPaginas: false } } : actual;
          }
          return {
            ...actual,
            [promo]: { ventas, pagina, hayMasPaginas: ventas.length === this.TAMANIO_PAGINA },
          };
        });
        this.cargandoPorPromo.update((actual) => ({ ...actual, [promo]: false }));
      });
  }

  private inicializarBusquedaConDebounce(): void {
    this.busquedaCambiada$
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((valor) => {
        this.busqueda.set(valor.trim());
        this.solicitarPagina(this.anioActual, 0);
        this.solicitarPagina(this.anioActual + 1, 0);
      });
  }

  actualizarBusqueda(valor: string): void {
    this.busquedaInput.set(valor);
    this.busquedaCambiada$.next(valor);
  }

  private solicitarPagina(promo: number, pagina: number): void {
    this.solicitudPaginaPorPromo.get(promo)?.next(pagina);
  }

  paginaAnterior(): void {
    const promo = this.promoSeleccionada();
    const actual = this.paginasPorPromo()[promo];
    if (!actual || actual.pagina === 0) return;
    this.solicitarPagina(promo, actual.pagina - 1);
  }

  paginaSiguiente(): void {
    const promo = this.promoSeleccionada();
    const actual = this.paginasPorPromo()[promo];
    if (!actual || !actual.hayMasPaginas) return;
    this.solicitarPagina(promo, actual.pagina + 1);
  }

  private recargarVentasDesdeInicio(): void {
    this.solicitarPagina(this.anioActual, 0);
    this.solicitarPagina(this.anioActual + 1, 0);
  }

  private recargarPaginaActual(): void {
    const promo = this.promoSeleccionada();
    const pagina = this.paginasPorPromo()[promo]?.pagina ?? 0;
    this.solicitarPagina(promo, pagina);
  }

  abrirFormulario(): void {
    this.error.set('');
    this.vistaFormulario.set(true);
    this.paso.set(1);
  }

  obtenerNroCuotasDispoinibles()
  {
    //ACA
    this.productosService.obtenerPlanesDisponibles().subscribe({
      next: (planes) => {
        this.planesDisponibles.set(planes);
      },
    });
  }

  cerrarFormulario(): void {
    this.vistaFormulario.set(false);
    this.error.set('');
    this.resetearFormulario();
  }

  irAPaso(numero: number): void {
    if (this.paso() == 1 && this.grupo.nivel != "Secundaria")
    {
      this.paso.set(3);
    }
    else if (numero < this.paso() || this.validarHasta(numero - 1)) this.paso.set(numero);
  }

  siguientePaso(): void 
  {
    if (!this.validarPaso()) return;
    
    this.paso.update((paso) => {
      if (paso === 1 && this.grupo.nivel !== 'Secundaria') 
      {
        return 3;
      }
      return Math.min(6, paso + 1)});
  }

  anteriorPaso(): void {
    this.paso.update((paso) => {
      if (paso === 3 && this.grupo.nivel !== 'Secundaria') 
      {
        return 1;
      }
      return Math.max(1, paso - 1)});
  }

  toggleVenta(idGrupo: number): void {
    this.ventasExpandidas.update((ids) => this.alternarId(ids, idGrupo));
  }

  estaVentaExpandida(idGrupo: number): boolean {
    return this.ventasExpandidas().includes(idGrupo);
  }

  abrirDetalleProductos(venta: PedidoResponseVentas): void {
    this.detalleProductosVenta.set(venta);
  }

  cerrarDetalleProductos(): void {
    this.detalleProductosVenta.set(null);
  }

  nombreProducto(idProducto: number): string {
    return this.productosDisponibles().find(
      (producto) => producto.id_producto === idProducto,
    )?.nombre ?? 'Producto no encontrado';
  }

  cantidadItemsPedido(venta: PedidoResponseVentas): number {
    return venta.productosPedidoDTO.length + venta.agregadosGlobalesDTO.length;
  }

  nombrePadrePrincipal(venta: PedidoResponseVentas): string {
    const padre = venta.padresResponsables?.[0];
    return padre ? `${padre.nombre} ${padre.apellido}`.trim() : '—';
  }

  idProducto(producto: ProductoConPrecioResponseDTO): number {
    return producto.id_producto;
  }

  cambiarAgregado(idAgregado: number, seleccionado: boolean): void {
    this.productoEnEdicion.agregados = seleccionado
      ? [...this.productoEnEdicion.agregados, idAgregado]
      : this.productoEnEdicion.agregados.filter((id) => id !== idAgregado);
    this.calcularProducto();
  }

  cambiarBandera(seleccionado: boolean): void {
    this.banderaSeleccionada = seleccionado;
    this.calcularProducto();
  }

  // Clave del plan para los <select> (cuotas + seña)
  clavePlan(plan: PlanCuotas): string
  {
    return clavePlan(plan);
  }

  // Etiqueta de un plan del catálogo (al elegir el plan en el alta o en la edición)
  etiquetaPlanCatalogo(plan: PlanCuotas): string
  {
    const activo = this.planesDisponibles().some((p) => clavePlan(p) === clavePlan(plan));
    return etiquetaPlan(plan.cuotas, plan.conSenia) + (activo ? '' : ' (desactivado)');
  }

  // Etiqueta de una venta ya creada: sale de lo guardado en el pedido
  etiquetaPlanVenta(venta: PedidoResponseVentas): string
  {
    return etiquetaPlan(venta.nroCuotas, venta.pedidoDTO.con_senia);
  }

  etiquetaCuotasProducto(producto: ProductoCarrito): string
  {
    return etiquetaPlan(producto.cuotas, producto.conSenia);
  }

  calcularProducto(): void {
    const { idProducto, cantidad, agregados } = this.productoEnEdicion;
    const plan = planDesdeClave(this.productoEnEdicion.plan);
    if (!idProducto || !cantidad || !plan) {
      this.productoCalculado.set(null);
      return;
    }
    const { cuotas, conSenia } = plan;

    // El tramo de precio se elige contando las prendas sin cargo (son gratis pero cuentan en cantidad).
    const cantidadTramo = Number(cantidad) + cantidadSinCargo(this.beneficiosSeleccionados(), Number(idProducto));
    // Solo vale la respuesta del último cálculo pedido: si llega una vieja (ej. se tildaron agregados rápido), se ignora
    const solicitud = ++this.solicitudCalculoAlta;
    this.productosService.obtenerPrecioBeneficioProducto(idProducto, cuotas, cantidadTramo, conSenia, undefined, this.pago.fechaSenia).subscribe({
      next: (precio) => {
        if (solicitud !== this.solicitudCalculoAlta) return;
        const producto = this.productosParaElegir().find(
          (item) => item.id_producto === idProducto,
        );
        const extras = this.agregadosIndividuales().filter((item) => agregados.includes(item.id));
        const preciosAgregados = this.preciosAgregados(agregados);
        const costoExtras = this.costoAgregados({ agregados, preciosAgregados });
        const nombresExtras = extras.map((item) => item.agregado);
        this.productoCalculado.set({
          idProducto,
          nombre: producto?.nombre ?? 'Producto',
          descripcion: [producto?.descripcion, ...nombresExtras]
            .filter(Boolean)
            .join(' · Agregado: '),
          cantidad,
          cuotas,
          conSenia,
          ...preciosConAgregados(precio, costoExtras, cuotas, conSenia),
          agregados,
          preciosAgregados,
          precioManual: null,
        });
      },
      error: () => {
        if (solicitud !== this.solicitudCalculoAlta) return;
        this.productoCalculado.set(null);
        this.error.set('No se pudo calcular el precio del producto seleccionado.');
      },
    });
  }

  agregarProductoAlCarrito(): void {
    const producto = this.productoCalculado();
    if (!producto) return;
    this.carrito.update((carrito) => [...carrito, producto]);
    this.productoEnEdicion = this.crearProductoEnEdicion();
    this.productoCalculado.set(null);
  }

  quitarProducto(indice: number): void {
    this.carrito.update((carrito) => carrito.filter((_, index) => index !== indice));
  }

  agregarBeneficio(): void {
    this.beneficiosSeleccionados.update((beneficios) => this.sumarBeneficio(beneficios, this.beneficioEnEdicion));
    this.beneficioEnEdicion = this.crearBeneficioEnEdicion();
    this.recalcularCarritoPorBeneficios();
  }

  /** Las prendas sin cargo cuentan para el tramo: si cambian los beneficios, se recalculan los precios del carrito. */
  private recalcularCarritoPorBeneficios(): void {
    if (this.productoCalculado()) this.calcularProducto();

    const productos = this.carrito();
    if (!productos.length) return;

    const recalculos = productos.map((producto) =>
      this.productosService
        .obtenerPrecioBeneficioProducto(
          producto.idProducto,
          producto.cuotas,
          producto.cantidad + cantidadSinCargo(this.beneficiosSeleccionados(), producto.idProducto),
          producto.conSenia,
          undefined,
          this.pago.fechaSenia,
        )
        .pipe(
          map((precio) => {
            // Con precio manual solo cambian los beneficios, el precio queda como lo cargaron
            if (producto.precioManual !== null) return producto;
            const costoExtras = this.costoAgregados(producto);
            return {
              ...producto,
              ...preciosConAgregados(precio, costoExtras, producto.cuotas, producto.conSenia),
            };
          }),
        ),
    );

    const solicitud = ++this.solicitudRecalculoAlta;
    forkJoin(recalculos).subscribe({
      next: (actualizados) => { if (solicitud === this.solicitudRecalculoAlta) this.carrito.set(actualizados); },
      error: () =>
        this.notificaciones.error({
          title: 'No se pudo recalcular',
          description: 'No se pudieron recalcular los precios con los beneficios elegidos.',
        }),
    });
  }

  /** Prendas sin cargo de un producto del carrito de alta (se suman a la cantidad que se muestra). */
  sinCargoAlta(idProducto: number): number {
    return cantidadSinCargo(this.beneficiosSeleccionados(), idProducto);
  }

  /** Prendas sin cargo de un producto del pedido en edición de plan. */
  sinCargoPlan(idProducto: number): number {
    return cantidadSinCargo(this.edicionPlan()?.beneficios, idProducto);
  }

  sinCargoVenta(venta: PedidoResponseVentas, idProducto: number) {
    return cantidadSinCargo(venta.beneficios, idProducto);
  }

  /** Agrega el beneficio elegido en el form (o suma la cantidad si ya estaba). */
  private sumarBeneficio(
    beneficios: BeneficioSeleccionado[],
    form: { idBeneficio: number; cantidad: number },
  ): BeneficioSeleccionado[] {
    const idBeneficio = Number(form.idBeneficio);
    const cantidad = Number(form.cantidad);
    const catalogo = this.beneficiosDisponibles().find((beneficio) => beneficio.id === idBeneficio);
    if (!catalogo || cantidad < 1) return beneficios;

    const indice = beneficios.findIndex((beneficio) => beneficio.id_beneficio === idBeneficio);
    if (indice === -1) {
      return [...beneficios, { id_beneficio: idBeneficio, beneficio: catalogo.beneficio, cantidad, id_producto: catalogo.id_producto }];
    }

    return beneficios.map((beneficio, i) =>
      i === indice ? { ...beneficio, cantidad: beneficio.cantidad + cantidad } : beneficio,
    );
  }

  private beneficiosAPost(beneficios: BeneficioSeleccionado[]): BeneficioPedidoPostDTO[] {
    return beneficios.map((beneficio) => ({ id_beneficio: beneficio.id_beneficio, cantidad: beneficio.cantidad }));
  }

  textoBeneficiosVenta(venta: PedidoResponseVentas): string {
    return formatearBeneficios(venta.beneficios);
  }

  quitarBeneficio(indice: number): void {
    this.beneficiosSeleccionados.update((beneficios) =>
      beneficios.filter((_, i) => i !== indice),
    );
    this.recalcularCarritoPorBeneficios();
  }

  textoBeneficios(): string {
    return formatearBeneficios(this.beneficiosSeleccionados());
  }

  totalSenia(): number {
    const productos = this.carrito().reduce(
      (total, producto) => total + producto.valorSenia * producto.cantidad,
      0,
    );
    // En pesos enteros, igual que se guarda (crear_pedido_completo): así lo que se paga coincide con la seña
    return Math.round(productos + this.parteBanderaAlta().senia - this.descuentoSenia());
  }

  // Descuento hermanos sobre la seña (sin bandera)
  descuentoSenia(): number {
    const productos = this.carrito().reduce((total, producto) => total + producto.valorSenia * producto.cantidad, 0);
    return descuentoHermanos(productos, Number(this.grupo.cantidad_egresados), Number(this.detallePedido.porcentaje_descuento_hermanos), Number(this.detallePedido.cantidad_hermanos));
  }

  // Parte de la bandera en la seña y en cada cuota (en cuotas iguales también va en la seña)
  private parteBanderaAlta(): { cuota: number; senia: number } {
    const plan = this.carrito()[0];
    if (!this.banderaSeleccionada || !plan) return { cuota: 0, senia: 0 };
    return parteAgregadoGlobal(this.bandera()?.precio ?? 0, plan.cuotas, plan.conSenia);
  }

  totalComprobantesSenia(): number {
    return this.comprobantesSenia().reduce((total, comprobante) => total + (comprobante.datos?.monto ?? 0), 0);
  }

  montoSeniaPagadoEfectivo(): number {
    if (this.pago.montoSeniaPagado !== null) return this.pago.montoSeniaPagado;
    if (this.archivosSenia.length > 0) {
      return Math.max(this.totalSenia() - this.totalComprobantesSenia(), 0);
    }
    return this.totalSenia();
  }

  totalSeniaIngresada(): number {
    const efectivo = this.pago.pagadaEfectivo ? this.montoSeniaPagadoEfectivo() : 0;
    return this.totalComprobantesSenia() + efectivo;
  }

  telefonoValido = telefonoValido;

  // Lo pagado en la venta no puede superar la seña: el excedente quedaría guardado como seña y no cubriría la cuota 1
  seniaExcedida(): boolean {
    return this.totalSeniaIngresada() > this.totalSenia() + 0.5;
  }

  actualizarMontoSeniaPagado(valor: number): void {
    this.pago.montoSeniaPagado = valor;
  }

  // Descuento hermanos sobre la cuota: % por hermano sobre la cuota de un egresado (sin bandera)
  descuentoCuotas(): number {
    const sinBandera = this.totalCuotasSinDescuento() - this.parteBanderaAlta().cuota;
    return descuentoHermanos(sinBandera, Number(this.grupo.cantidad_egresados), Number(this.detallePedido.porcentaje_descuento_hermanos), Number(this.detallePedido.cantidad_hermanos));
  }

  totalCuotas(): number {
    return this.totalCuotasSinDescuento() - this.descuentoCuotas();
  }

  cuotaPorAlumno(): number {
    const cantidad = Number(this.grupo.cantidad_egresados) || 0;
    return cantidad ? this.totalCuotas() / cantidad : 0;
  }

  cambiarFechaSenia(): void {
    this.actualizarFechaPrimeraCuota();
    if (!this.pago.fechaSenia) return;
    this.productosService.obtenerAgregados(undefined, this.pago.fechaSenia).subscribe({
      next: (agregados) => {
        this.agregadosDisponibles.set(agregados);
        this.carrito.update((carrito) => carrito.map((producto) => ({ ...producto, preciosAgregados: this.preciosAgregados(producto.agregados) })));
        this.recalcularCarritoPorBeneficios();
      },
      error: () => this.error.set('No se pudieron cargar los precios de esa fecha.'),
    });
  }

  actualizarFechaPrimeraCuota(): void {
    if (!this.pago.fechaSenia) return;
    const fecha = new Date(`${this.pago.fechaSenia}T00:00:00`);
    fecha.setDate(fecha.getDate() + 30);
    this.pago.fechaPrimeraCuota = fecha.toISOString().slice(0, 10);
  }

  seleccionarArchivosSenia(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;

    const nuevosArchivos = Array.from(input.files);
    const indiceInicial = this.archivosSenia.length;
    this.archivosSenia = [...this.archivosSenia, ...nuevosArchivos];
    this.comprobantesSenia.update((comprobantes) => [
      ...comprobantes,
      ...nuevosArchivos.map(() => ({
        datos: null,
        verificando: true,
        error: '',
        entidadPago: '',
        requiereIngresoManual: false,
        manualNroTransferencia: '',
        manualMonto: null,
        manualBanco: '',
        entidadPagoPersonalizada: false,
      })),
    ]);

    input.value = '';
    nuevosArchivos.forEach((archivo, offset) =>
      this.verificarComprobante(archivo, indiceInicial + offset),
    );
  }

  seleccionarRecursosAdicionales(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;

    const nuevosArchivos = Array.from(input.files);
    this.archivosRecursosAdicionales = [...this.archivosRecursosAdicionales, ...nuevosArchivos];

    input.value = '';
  }

  quitarArchivoSenia(indice: number): void {
    this.archivosSenia = this.archivosSenia.filter((_, index) => index !== indice);
    this.comprobantesSenia.update((comprobantes) =>
      comprobantes.filter((_, index) => index !== indice),
    );
  }

  private verificarComprobante(archivo: File, indice: number): void {
    this.pagosService.comprobarDatosComprobante(archivo).subscribe({
      next: (datos) => {
        this.comprobantesSenia.update((comprobantes) =>
          comprobantes.map((c, i) => (i === indice ? { ...c, datos, verificando: false, error: '' } : c)),
        );
      },
      error: (err: HttpErrorResponse) => {
        // Si no se detectó una cuenta de la empresa se avisa con un mensaje propio, pero se permite la carga manual
        const cuentaInvalida = err.error?.codigo === 'CUENTA_DESTINO_INVALIDA';
        this.comprobantesSenia.update((comprobantes) =>
          comprobantes.map((c, i) =>
            i === indice
              ? {
                  ...c,
                  datos: null,
                  verificando: false,
                  error: cuentaInvalida
                    ? 'No pudimos confirmar que sea una transferencia a una cuenta de Crearte. Revisá que el destino sea Centro Logístico Sur SRL o Coassini Adrián Alejandro: si lo es, ingresá los datos manualmente; si no, quitalo y subí el comprobante correcto.'
                    : 'No se pudieron extraer los datos del comprobante. Verificá el archivo e intentá nuevamente, o ingresá los datos manualmente.',
                  requiereIngresoManual: true,
                }
              : c,
          ),
        );
      },
    });
  }

  actualizarEntidadComprobante(indice: number, entidadPago: string): void {
    this.comprobantesSenia.update((comprobantes) =>
      comprobantes.map((c, i) => {
        if (i !== indice) return c;
        if (entidadPago === 'Otra') {
          return { ...c, entidadPagoPersonalizada: true, entidadPago: '' };
        }
        return { ...c, entidadPagoPersonalizada: false, entidadPago };
      }),
    );
  }

  actualizarEntidadPagoPersonalizada(indice: number, entidadPago: string): void {
    this.comprobantesSenia.update((comprobantes) =>
      comprobantes.map((c, i) => (i === indice ? { ...c, entidadPago } : c)),
    );
  }

  actualizarDatoManualComprobante(
    indice: number,
    campo: 'nro_transferencia' | 'monto' | 'banco',
    valor: string,
  ): void {
    this.comprobantesSenia.update((comprobantes) =>
      comprobantes.map((c, i) => {
        if (i !== indice) return c;

        const actualizado = { ...c };
        if (campo === 'nro_transferencia') actualizado.manualNroTransferencia = valor.trim();
        if (campo === 'banco') actualizado.manualBanco = valor;
        if (campo === 'monto') actualizado.manualMonto = valor === '' ? null : Number(valor);

        const completo = Boolean(
          actualizado.manualNroTransferencia &&
            actualizado.manualBanco &&
            actualizado.manualMonto &&
            actualizado.manualMonto > 0,
        );

        actualizado.datos = completo
          ? {
              nro_transferencia: actualizado.manualNroTransferencia,
              monto: actualizado.manualMonto!,
              banco: actualizado.manualBanco,
            }
          : null;
        actualizado.error = completo ? '' : c.error;

        return actualizado;
      }),
    );
  }

  quitarArchivoRecursoAdicional(indice: number): void {
    this.archivosRecursosAdicionales = this.archivosRecursosAdicionales.filter(
      (_, index) => index !== indice,
    );
  }

  guardarVenta(): void {
    if (!this.validarHasta(6)) return;
    const usuario = this.obtenerUsuario();
    if (!usuario) {
      this.notificaciones.warning({
        title: 'Sesión no encontrada',
        description: 'No se encontró la sesión de la vendedora. Volvé a iniciar sesión.',
      });
      return;
    }

    this.guardando.set(true);
    this.error.set('');
    const idPedido = Date.now();

    this.subirArchivos(idPedido).subscribe({
      next: ({ urlsSenia, urlsRecursos }) => {
        const pedido = this.crearPedido(usuario, idPedido);
        pedido.pagosDTO = this.construirPagosDTO(idPedido, urlsSenia);
        const recursos = this.construirDocumentosRecursos(urlsRecursos);
        if (recursos.length) pedido.documentoDTO = recursos;

        this.gestionPedidosService.agregarPedido(pedido).subscribe({
          next: (respuesta) => {
            // TODO: solo para pruebas. El cliente se crea sin contraseña; el link para
            // crearla se genera con POST /clientes-auth/grupos/:idGrupo/link-activacion.
            console.log('Cliente creado ->', 'usuario:', respuesta.usuario, '| pedido:', respuesta.id_pedido);

            this.guardando.set(false);
            this.notificaciones.success({
              title: 'Venta guardada',
              description: 'La venta se registró correctamente.',
            });
            this.cerrarFormulario();
            this.recargarVentasDesdeInicio();
          },
          error: (err: HttpErrorResponse) => {
            this.guardando.set(false);
            this.notificarErrorGuardado(err);
          },
        });
      },
      error: (err: Error) => {
        this.guardando.set(false);
        this.notificaciones.error({
          title: 'Error al subir archivos',
          description: `${err?.message ?? 'No se pudieron subir los archivos adjuntos.'} La venta no se guardó: intentá nuevamente.`,
        });
      },
    });
  }

  private subirArchivos(idPedido: number): Observable<{ urlsSenia: string[]; urlsRecursos: string[] }> {

    const subidasSenia= this.archivosSenia.map((archivo, index) =>
      this.storageService.subirImagen({
        archivo,
        nombreArchivo:  `senia-${index + 1}-${this.colegio.nombre}-${Date.now()}-${archivo.name}`        
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]/g, '-'),
        carpetaGuardado: "senias"
      }).pipe(
        map(({ ruta }) => ruta),
        // Si falla un comprobante no se guarda la venta: quedaría el pago de seña sin comprobante
        catchError(() => throwError(() => new Error(`No se pudo subir el comprobante "${archivo.name}".`))),
    ));

    const subidasRecursos= this.archivosRecursosAdicionales.map((archivo, index) =>
      this.storageService.subirImagen({
        archivo,
        nombreArchivo:  `recurso-${index + 1}-${this.colegio.nombre}-${Date.now()}-${archivo.name}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]/g, '-'),
        carpetaGuardado: "recursos_adicionales"
      }).pipe(
        map(({ ruta }) => ruta),
        catchError(() => throwError(() => new Error(`No se pudo subir el archivo "${archivo.name}".`))),
    ));

    const urlsSenia$ =subidasSenia.length > 0? forkJoin(subidasSenia): of<string[]>([]);

    const urlsRecursos$ =subidasRecursos.length > 0? forkJoin(subidasRecursos): of<string[]>([]);

    return forkJoin({urlsSenia: urlsSenia$,urlsRecursos: urlsRecursos$});
  }

  private construirDocumentosRecursos(urlsRecursos: string[]): DocumentoDTO[] {
    return urlsRecursos
      .filter((url) => url)
      .map((url) => ({ tipo: 'recurso adicional', archivo_url: url }));
  }

  private notificarErrorGuardado(err: HttpErrorResponse): void {
    const mensajeBackend: string = err?.error?.message ?? '';

    if (err.status === 0) {
      this.notificaciones.error({
        title: 'Sin conexión',
        description: 'No se pudo conectar con el servidor. Verificá tu conexión a internet.',
      });
      return;
    }

    if (err.status === 401 || err.status === 403) {
      this.notificaciones.error({
        title: 'Sesión no válida',
        description: 'No tenés permisos o tu sesión expiró. Volvé a iniciar sesión.',
      });
      return;
    }

    if (/duplicate key|unique constraint/i.test(mensajeBackend)) {
      this.notificaciones.error({
        title: 'Registro duplicado',
        description: 'Ya existe un registro con esos datos.',
      });
      return;
    }

    if (/null value.*not-null constraint/i.test(mensajeBackend)) {
      this.notificaciones.error({
        title: 'Faltan datos',
        description: 'Falta completar un campo obligatorio. Revisá el formulario e intentá nuevamente.',
      });
      return;
    }

    if (/invalid input syntax for type (date|timestamp)/i.test(mensajeBackend)) {
      this.notificaciones.error({
        title: 'Fecha inválida',
        description: 'Una de las fechas ingresadas no es válida.',
      });
      return;
    }

    if (/invalid input syntax/i.test(mensajeBackend)) {
      this.notificaciones.error({
        title: 'Datos inválidos',
        description: 'Uno de los valores ingresados no tiene un formato válido.',
      });
      return;
    }

    if (/violates foreign key constraint/i.test(mensajeBackend)) {
      this.notificaciones.error({
        title: 'Referencia inválida',
        description: 'Uno de los datos seleccionados (producto, colegio, etc.) ya no existe.',
      });
      return;
    }

    if (err.status >= 500) {
      this.notificaciones.error({
        title: 'Error del servidor',
        description: 'Ocurrió un error interno. Intentá nuevamente en unos minutos.',
      });
      return;
    }

    this.notificaciones.error({
      title: 'No se pudo guardar la venta',
      description: mensajeBackend || 'Ocurrió un error inesperado. Intentá nuevamente.',
    });
  }

  private obtenerProductos(): void {
    this.productosService.obtenerProductos().subscribe({
      next: (productos) => this.productosDisponibles.set(productos),
      error: () => this.error.set('No se pudieron cargar los productos.'),
    });
  }

  private obtenerAgregados(): void {
    this.productosService.obtenerAgregados(undefined, this.pago.fechaSenia).subscribe({
      next: (agregados) => this.agregadosDisponibles.set(agregados),
      error: () => this.error.set('No se pudieron cargar los agregados.'),
    });
  }

    private obtenerBeneficios(): void {
    this.gestionPedidosService.obtenerBeneficios().subscribe({
      next: (beneficios) => this.beneficiosDisponibles.set(beneficios),
      error: () => this.error.set('No se pudieron cargar los beneficios.'),})
  }

  private validarPaso(): boolean {
    return this.validarHasta(this.paso());
  }

  private validarHasta(paso: number): boolean {
    const validadores: Record<number, () => boolean> = {
      1: () => Boolean(this.colegio.nombre && this.colegio.localidad && this.colegio.provincia && this.grupo.orientacion && this.grupo.turno && this.grupo.nivel && Number(this.grupo.cantidad_egresados) > 0),
      2: () =>this.grupo.nivel !== 'Secundaria' ||this.alumnosResponsables.every((alumno) =>Boolean(alumno.nombre && alumno.apellido && telefonoValido(alumno.telefono))),
      3: () => this.padresResponsables.every((padre) => Boolean(padre.nombre && padre.apellido && telefonoValido(padre.telefono) && padre.dni)),
      4: () => Boolean(this.pago.fechaSenia) && this.carrito().length > 0,
      5: () => Boolean(this.detallePedido.talles),
      6: () => {
        if (!this.pago.fechaSenia || !this.pago.fechaPrimeraCuota) return false;
        if (this.seniaExcedida()) return false;
        if (this.pago.pagadaEfectivo && this.montoSeniaPagadoEfectivo() <= 0) return false;
        if (this.archivosSenia.length > 0) {
          const comprobantes = this.comprobantesSenia();
          const todosListos =
            comprobantes.length === this.archivosSenia.length &&
            comprobantes.every((c) => c.datos && !c.verificando && !c.error && c.entidadPago);
          return todosListos;
        }
        return this.pago.pagadaEfectivo && this.montoSeniaPagadoEfectivo() > 0;
      },
    };
    for (let indice = 1; indice <= paso; indice += 1) {
      if (!validadores[indice]()) {
        this.error.set(
          indice === 6 && this.seniaExcedida()
            ? 'El monto pagado supera el total de la seña. Corregí los montos de los comprobantes o del efectivo.'
            : (indice === 2 || indice === 3)
              ? `Completá los campos requeridos del paso ${indice}. Los teléfonos van con código de área, sin 0 ni 15 (10 números, ej. 11 2345-6789).`
              : `Completá los campos requeridos del paso ${indice}.`,
        );
        return false;
      }
    }
    this.error.set('');
    return true;
  }

  private capitalizarInicial(valor: string): string {
    const limpio = valor.trim();
    return limpio ? limpio.charAt(0).toUpperCase() + limpio.slice(1) : limpio;
  }

  private crearPedido(usuario: Usuario, idPedido: number): CrearPedidoDTO {
    return {
      colegioDTO: {
        ...this.colegio,
        nombre: this.capitalizarInicial(this.colegio.nombre),
        localidad: this.capitalizarInicial(this.colegio.localidad),
      },
      grupoDTO: { ...this.grupo, id_colegio: 0, cantidad_egresados: Number(this.grupo.cantidad_egresados), fecha_venta: this.pago.fechaSenia },
      pedidoDTO: {
        id_grupo: 0,
        id_vendedora: usuario.id,
        id_disenadora: 0,
        talles: this.detallePedido.talles,
        envio_gratis: this.detallePedido.envio_gratis,
        observaciones: this.capitalizarInicial(this.detallePedido.observaciones),
        estado_general: 'Venta realizada',
        fecha_aprobacion_boceto: null,
        fecha_aprobacion_talles: null,
        colores: this.capitalizarInicial(this.detallePedido.colores),
        molderias: this.capitalizarInicial(this.detallePedido.molderias),
        cantidad_hermanos: Number(this.detallePedido.cantidad_hermanos) || 0,
        porcentaje_descuento_hermanos: Number(this.detallePedido.porcentaje_descuento_hermanos) || 0,
        estado_talles: '',
        estado_boceto: '',
        con_senia: this.carrito()[0]?.conSenia ?? false,
        // Seña acordada: en cuotas iguales incluye la parte de la bandera, que no está en los productos
        senia_total: this.totalSenia(),
      },
      productosPedidoDTO: this.carrito().map((producto, indice) => ({
        id_pedido: idPedido,
        id_producto_original: producto.idProducto,
        descripcion: producto.descripcion,
        valor_senia: producto.valorSenia,
        valor_cuota: producto.valorCuota,
        precio_manual: producto.precioManual,
        cantidad: producto.cantidad,
        agregados: this.agregadosAPost(producto),
      })),
      agregadosGlobalesDTO:
        this.banderaSeleccionada && this.bandera() ? [{ id_agregado: this.bandera()!.id, precio: this.bandera()!.precio }] : [],
      beneficiosDTO: this.beneficiosAPost(this.beneficiosSeleccionados()),
      padresResponsablesDTO: this.padresResponsables.map((padre) => ({
        ...padre,
        nombre: this.capitalizarInicial(padre.nombre),
        apellido: this.capitalizarInicial(padre.apellido),
        id_grupo: 0,
      })),
      alumnosResponsablesDTO: this.alumnosResponsables[0].nombre == '' ? [] : this.alumnosResponsables.map((alumno) => ({
        ...alumno,
        nombre: this.capitalizarInicial(alumno.nombre),
        apellido: this.capitalizarInicial(alumno.apellido),
        id_grupo: 0,
      })),
      pagosDTO: [],
      movimientoDTO: { id_grupo: 0, importe: this.totalSenia(), fecha: this.pago.fechaSenia },
      primerCuota: { id_pedido: idPedido, numero: 1, fecha_vencimiento: new Date(`${this.pago.fechaPrimeraCuota}T00:00:00`), importe: this.totalCuotas() },
      nroCuotas: this.carrito()[0]?.cuotas ?? 0,
    };
  }

  private construirPagosDTO(idPedido: number, urlsSenia: string[]): PagoDTO[] {
    const fecha = new Date(`${this.pago.fechaSenia}T00:00:00`);
    const comprobantes = this.comprobantesSenia();

    const pagos: PagoDTO[] = comprobantes.map((comprobante, indice) => ({
      id_pedido: idPedido,
      nro_transferencia: comprobante.datos?.nro_transferencia ?? '',
      monto: comprobante.datos?.monto ?? 0,
      motivo: 'Seña',
      fecha,
      aprobado: true,
      banco: comprobante.datos?.banco ?? '',
      entidad_pago: comprobante.entidadPago,
      documentoDTO: urlsSenia[indice] ? { tipo: 'senia', archivo_url: urlsSenia[indice] } : undefined,
    }));

    if (this.pago.pagadaEfectivo && this.montoSeniaPagadoEfectivo() > 0) {
      pagos.push({
        id_pedido: idPedido,
        nro_transferencia: '',
        monto: this.montoSeniaPagadoEfectivo(),
        motivo: 'Seña',
        fecha,
        aprobado: true,
        banco: 'Efectivo',
        entidad_pago: '',
      });
    }

    return pagos;
  }

  private totalCuotasSinDescuento(): number {
    const productos = this.carrito().reduce(
      (total, producto) => total + producto.valorCuota * producto.cantidad,
      0,
    );
    // La bandera se cobra una vez, repartida entre los pagos del plan
    return productos + this.parteBanderaAlta().cuota;
  }

  private obtenerUsuario(): Usuario | null {
    try {
      const guardado = localStorage.getItem('usuario');
      return guardado ? (JSON.parse(guardado) as Usuario) : null;
    } catch {
      return null;
    }
  }

  private resetearFormulario(): void {
    this.colegio = this.crearColegio();
    this.grupo = this.crearGrupo();
    this.alumnosResponsables = [this.crearAlumno(), this.crearAlumno()];
    this.padresResponsables = [this.crearPadre(), this.crearPadre(), this.crearPadre()];
    this.productoEnEdicion = this.crearProductoEnEdicion();
    this.detallePedido = this.crearDetallePedido();
    this.pago = this.crearPago();
    this.carrito.set([]);
    this.beneficiosSeleccionados.set([]);
    this.productoCalculado.set(null);
    this.banderaSeleccionada = false;
    this.archivosSenia = [];
    this.archivosRecursosAdicionales = [];
    this.comprobantesSenia.set([]);
    if (this.archivoSeniaInputRef) this.archivoSeniaInputRef.nativeElement.value = '';
    if (this.recursosAdicionalesInputRef) this.recursosAdicionalesInputRef.nativeElement.value = '';
  }

  private alternarId(ids: number[], id: number): number[] {
    return ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
  }

  private crearColegio() {
    return { nombre: '', localidad: '', provincia: '', zona_sur: false };
  }

  private crearGrupo() {
    return { promo: this.anioActual, orientacion: '', turno: '', nivel: '', cantidad_egresados: 0 };
  }

  private crearAlumno() {
    return { nombre: '', apellido: '', telefono: '' };
  }

  private crearPadre() {
    return { nombre: '', apellido: '', telefono: '', dni: '' };
  }

  private crearProductoEnEdicion() {
    return { idProducto: 0, cantidad: 0, plan: '', agregados: [] as number[] };   // plan: clave cuotas-seña
  }

  private crearProductoEnEdicionPlan() {
    return { idProducto: 0, cantidad: 0, agregados: [] as number[] };
  }

  private crearBeneficioEnEdicion() {
    return { idBeneficio: 0, cantidad: 1 };
  }

  private crearDetallePedido() {
    return { talles: '', colores: '',molderias: '', cantidad_hermanos: 0, porcentaje_descuento_hermanos: 0, envio_gratis: false, observaciones: '' };
  }

  private crearPago() {
    const fechaSenia = this.hoy;
    const primeraCuota = new Date(`${fechaSenia}T00:00:00`);
    primeraCuota.setDate(primeraCuota.getDate() + 30);
    return { fechaSenia, fechaPrimeraCuota: primeraCuota.toISOString().slice(0, 10), pagadaEfectivo: false, montoSeniaPagado: null as number | null };
  }

  abrirEdicion(producto: any) 
  {
  this.editando.set(true);
  }

  guardarEdicion(nuevaSenia: number, nuevaCuota:number, nuevaDescripcion: string) 
  {
    if(this.productoCalculado() != null)
    {
      const actual = this.productoCalculado();

      if (actual != null) 
      {
        // La cuota del input incluye los agregados; el precio manual se guarda sin ellos
        const parteAgregados = parteAgregadosPorPago(this.costoAgregados(actual), actual.cuotas, actual.conSenia);
        this.productoCalculado.update(producto => ({
          ...producto!,
          valorSenia: nuevaSenia,
          valorCuota: nuevaCuota,
          precioManual: nuevaCuota - parteAgregados,
          descripcion: nuevaDescripcion}));
          this.cancelarEdicion();
      }
    }
  }  

  cancelarEdicion() 
  {
    this.editando.set(false);
  }

  //MODIFICACIONES

  //--- Beneficio ---

  abrirEdicionBeneficio(venta: PedidoResponseVentas): void {
    this.beneficiosSeleccionadosEdicion.set(
      (venta.beneficios ?? []).map((b) => ({ id_beneficio: b.id_beneficio, beneficio: b.beneficio, cantidad: b.cantidad, id_producto: b.id_producto })),
    );
    this.beneficioEnEdicionForm = this.crearBeneficioEnEdicion();
    this.edicionBeneficio.set(venta);
  }

  cerrarEdicionBeneficio(): void {
    this.edicionBeneficio.set(null);
    this.beneficiosSeleccionadosEdicion.set([]);
    this.beneficioEnEdicionForm = this.crearBeneficioEnEdicion();
  }

  agregarBeneficioEdicion(): void {
    this.beneficiosSeleccionadosEdicion.update((beneficios) => this.sumarBeneficio(beneficios, this.beneficioEnEdicionForm));
    this.beneficioEnEdicionForm = this.crearBeneficioEnEdicion();
  }

  quitarBeneficioEdicion(indice: number): void {
    this.beneficiosSeleccionadosEdicion.update((beneficios) =>
      beneficios.filter((_, i) => i !== indice),
    );
  }

  textoBeneficiosEdicion(): string {
    return formatearBeneficios(this.beneficiosSeleccionadosEdicion());
  }

  guardarEdicionBeneficio(): void {
    const venta = this.edicionBeneficio();
    const idPedido = venta?.productosPedidoDTO[0]?.id_pedido;
    if (!venta || !idPedido) return;

    const beneficios = this.beneficiosAPost(this.beneficiosSeleccionadosEdicion());

    this.guardandoBeneficio.set(true);
    this.gestionPedidosService.modificarBeneficios(beneficios, idPedido).subscribe({
      next: () => {
        this.guardandoBeneficio.set(false);
        this.notificaciones.success({
          title: 'Beneficios actualizados',
          description: 'Los beneficios del pedido se modificaron correctamente.',
        });
        this.cerrarEdicionBeneficio();
        this.recargarPaginaActual();
      },
      error: (err: HttpErrorResponse) => {
        this.guardandoBeneficio.set(false);
        this.notificarErrorGuardado(err);
      },
    });
  }

  //--- Productos y plan de cuotas ---

  abrirEdicionPlan(venta: PedidoResponseVentas): void {
    const cuotas = venta.nroCuotas;
    const conSenia = venta.pedidoDTO.con_senia;
    this.carritoEdicionPlan.set(
      venta.productosPedidoDTO.map((producto) => this.productoPedidoAProductoCarrito(producto, cuotas, conSenia)),
    );
    this.banderaSeleccionadaPlan = this.bandera()
      ? venta.agregadosGlobalesDTO.some((agregado) => agregado.id_agregado === this.bandera()!.id)
      : false;
    this.cuotasPlanSeleccionadas.set(cuotas);
    this.conSeniaPlanSeleccionada.set(conSenia);
    this.planOriginalEdicion.set({ cuotas, conSenia });
    this.productoEnEdicionPlan = this.crearProductoEnEdicionPlan();
    this.productoCalculadoPlan.set(null);
    this.indiceEdicionProductoPlan.set(null);
    this.edicionPlan.set(venta);
  }

  cerrarEdicionPlan(): void {
    this.edicionPlan.set(null);
    this.carritoEdicionPlan.set([]);
    this.productoEnEdicionPlan = this.crearProductoEnEdicionPlan();
    this.productoCalculadoPlan.set(null);
    this.indiceEdicionProductoPlan.set(null);
    this.banderaSeleccionadaPlan = false;
  }

  cambiarCuotasPlan(clave: string): void {
    const plan = planDesdeClave(clave);
    if (!plan) return;
    const nuevasCuotas = plan.cuotas;
    this.cuotasPlanSeleccionadas.set(plan.cuotas);
    this.conSeniaPlanSeleccionada.set(plan.conSenia);

    const productos = this.carritoEdicionPlan();
    if (!productos.length) return;

    const recalculos = productos.map((producto) =>
      this.productosService
        .obtenerPrecioBeneficioProducto(
          producto.idProducto,
          nuevasCuotas,
          producto.cantidad + cantidadSinCargo(this.edicionPlan()?.beneficios, producto.idProducto),
          plan.conSenia,
          this.edicionPlan()?.pedidoDTO.id_grupo,
        )
        .pipe(
          map((precio) => {
            const costoExtras = this.costoAgregados(producto);
            return {
              ...producto,
              cuotas: nuevasCuotas,
              conSenia: plan.conSenia,
              ...preciosConAgregados(precio, costoExtras, nuevasCuotas, plan.conSenia),
              // El precio manual era por cuota de otro plan: vuelve al de lista (si quieren, lo cargan de nuevo)
              precioManual: null,
            };
          }),
        ),
    );

    const solicitud = ++this.solicitudRecalculoPlan;
    forkJoin(recalculos).subscribe({
      next: (actualizados) => { if (solicitud === this.solicitudRecalculoPlan) this.carritoEdicionPlan.set(actualizados); },
      error: () =>
        this.notificaciones.error({
          title: 'No se pudo recalcular',
          description: 'No se pudieron recalcular los precios para el nuevo plan de cuotas.',
        }),
    });
  }

  cambiarAgregadoPlan(idAgregado: number, seleccionado: boolean): void {
    this.productoEnEdicionPlan.agregados = seleccionado
      ? [...this.productoEnEdicionPlan.agregados, idAgregado]
      : this.productoEnEdicionPlan.agregados.filter((id) => id !== idAgregado);
    this.calcularProductoPlan();
  }

  cambiarBanderaPlan(seleccionado: boolean): void {
    this.banderaSeleccionadaPlan = seleccionado;
  }

  calcularProductoPlan(): void {
    const { idProducto, cantidad, agregados } = this.productoEnEdicionPlan;
    const cuotas = this.cuotasPlanSeleccionadas();
    const conSenia = this.conSeniaPlanSeleccionada();
    if (!idProducto || !cantidad || !cuotas) {
      this.productoCalculadoPlan.set(null);
      return;
    }

    const cantidadTramo = Number(cantidad) + cantidadSinCargo(this.edicionPlan()?.beneficios, Number(idProducto));
    // Solo vale la respuesta del último cálculo pedido (las viejas se ignoran)
    const solicitud = ++this.solicitudCalculoPlan;
    this.productosService.obtenerPrecioBeneficioProducto(idProducto, cuotas, cantidadTramo, conSenia, this.edicionPlan()?.pedidoDTO.id_grupo).subscribe({
      next: (precio) => {
        if (solicitud !== this.solicitudCalculoPlan) return;
        const producto = this.productosParaElegir().find((item) => item.id_producto === idProducto);
        const extras = this.agregadosIndividuales().filter((item) => agregados.includes(item.id));
        // Si se está editando una línea que ya existía, sus agregados conservan el precio cobrado
        const indiceEdicion = this.indiceEdicionProductoPlan();
        const previos = indiceEdicion !== null ? this.carritoEdicionPlan()[indiceEdicion]?.preciosAgregados : undefined;
        const preciosAgregados = this.preciosAgregados(agregados, previos);
        const costoExtras = this.costoAgregados({ agregados, preciosAgregados });
        const nombresExtras = extras.map((item) => item.agregado);
        // Una línea con precio manual lo conserva (se cambia desde el presupuesto del cliente)
        const precioManual = indiceEdicion !== null ? this.carritoEdicionPlan()[indiceEdicion]?.precioManual ?? null : null;
        this.productoCalculadoPlan.set({
          idProducto,
          nombre: producto?.nombre ?? 'Producto',
          descripcion: [producto?.descripcion, ...nombresExtras].filter(Boolean).join(' · Agregado: '),
          cantidad,
          cuotas,
          conSenia,
          ...aplicarPrecioManual(preciosConAgregados(precio, costoExtras, cuotas, conSenia), precioManual, costoExtras, cuotas, conSenia),
          agregados,
          preciosAgregados,
          precioManual,
        });
      },
      error: () => {
        if (solicitud !== this.solicitudCalculoPlan) return;
        this.productoCalculadoPlan.set(null);
        this.error.set('No se pudo calcular el precio del producto seleccionado.');
      },
    });
  }

  agregarProductoAlCarritoPlan(): void {
    const producto = this.productoCalculadoPlan();
    if (!producto) return;

    const indice = this.indiceEdicionProductoPlan();
    this.carritoEdicionPlan.update((carrito) =>
      indice === null
        ? [...carrito, producto]
        : carrito.map((item, i) => (i === indice ? producto : item)),
    );
    this.productoEnEdicionPlan = this.crearProductoEnEdicionPlan();
    this.productoCalculadoPlan.set(null);
    this.indiceEdicionProductoPlan.set(null);
  }

  editarProductoPlan(indice: number): void {
    const producto = this.carritoEdicionPlan()[indice];
    if (!producto) return;

    this.productoEnEdicionPlan = {
      idProducto: producto.idProducto,
      cantidad: producto.cantidad,
      agregados: [...producto.agregados],
    };
    this.indiceEdicionProductoPlan.set(indice);
    this.calcularProductoPlan();
  }

  cancelarEdicionProductoPlan(): void {
    this.productoEnEdicionPlan = this.crearProductoEnEdicionPlan();
    this.productoCalculadoPlan.set(null);
    this.indiceEdicionProductoPlan.set(null);
  }

  quitarProductoPlan(indice: number): void {
    if (this.indiceEdicionProductoPlan() !== null) this.cancelarEdicionProductoPlan();
    this.carritoEdicionPlan.update((carrito) => carrito.filter((_, index) => index !== indice));
  }

  nombresAgregados(ids: number[]): string {
    return this.agregadosDisponibles()
      .filter((agregado) => ids.includes(agregado.id))
      .map((agregado) => agregado.agregado)
      .join(', ');
  }

  // Si el pedido ya tenía la bandera se mantiene el precio con que se cobró; si se agrega ahora, va el del catálogo
  precioBanderaPlan(): number {
    const bandera = this.bandera();
    if (!bandera) return 0;
    const guardada = this.edicionPlan()?.agregadosGlobalesDTO.find((agregado) => agregado.id_agregado === bandera.id);
    return guardada ? Number(guardada.precio) : Number(bandera.precio);
  }

  totalSeniaPlan(): number {
    const productos = this.carritoEdicionPlan().reduce((total, producto) => total + producto.valorSenia * producto.cantidad, 0);
    // En pesos enteros, igual que la guarda modificar_plan_pedido
    return Math.round(productos + this.parteBanderaPlan().senia - this.descuentoSeniaPlan());
  }

  // Egresados, % y hermanos del pedido en edición (los originales de la venta)
  private datosDescuentoPlan(): { egresados: number; porcentaje: number; hermanos: number } | null {
    const venta = this.edicionPlan();
    if (!venta) return null;
    return {
      egresados: Number(venta.grupoDTO?.cantidad_egresados) || 0,
      porcentaje: Number(venta.pedidoDTO.porcentaje_descuento_hermanos) || 0,
      hermanos: Number(venta.pedidoDTO.cantidad_hermanos) || 0,
    };
  }

  descuentoSeniaPlan(): number {
    const datos = this.datosDescuentoPlan();
    if (!datos) return 0;
    const productos = this.carritoEdicionPlan().reduce((total, producto) => total + producto.valorSenia * producto.cantidad, 0);
    return descuentoHermanos(productos, datos.egresados, datos.porcentaje, datos.hermanos);
  }

  // Parte de la bandera en la seña y en cada cuota del plan elegido (en cuotas iguales también va en la seña)
  private parteBanderaPlan(): { cuota: number; senia: number } {
    const cuotas = this.cuotasPlanSeleccionadas();
    if (!this.banderaSeleccionadaPlan || !this.bandera() || !cuotas) return { cuota: 0, senia: 0 };
    return parteAgregadoGlobal(this.precioBanderaPlan(), cuotas, this.conSeniaPlanSeleccionada());
  }

  totalCuotasPlanSinDescuento(): number {
    const productos = this.carritoEdicionPlan().reduce(
      (total, producto) => total + producto.valorCuota * producto.cantidad,
      0,
    );
    // La bandera se cobra una vez, repartida entre los pagos del plan
    return productos + this.parteBanderaPlan().cuota;
  }

  descuentoCuotasPlan(): number {
    const datos = this.datosDescuentoPlan();
    if (!datos) return 0;
    const sinBandera = this.totalCuotasPlanSinDescuento() - this.parteBanderaPlan().cuota;
    return descuentoHermanos(sinBandera, datos.egresados, datos.porcentaje, datos.hermanos);
  }

  totalCuotasPlan(): number {
    return this.totalCuotasPlanSinDescuento() - this.descuentoCuotasPlan();
  }

  guardarEdicionPlan(): void {
    const venta = this.edicionPlan();
    const idPedido = venta?.productosPedidoDTO[0]?.id_pedido;
    const productos = this.carritoEdicionPlan();
    if (!venta || !idPedido || !productos.length) return;

    const dto: ModificarPlanPedidoDTO = {
      id_pedido: idPedido,
      productos: productos.map((producto) => ({
        id_pedido: idPedido,
        id_producto_original: producto.idProducto,
        descripcion: producto.descripcion,
        valor_senia: producto.valorSenia,
        valor_cuota: producto.valorCuota,
        precio_manual: producto.precioManual,
        cantidad: producto.cantidad,
        agregados: this.agregadosAPost(producto),
      })),
      agregadosGlobales:
        this.banderaSeleccionadaPlan && this.bandera() ? [{ id_agregado: this.bandera()!.id, precio: this.precioBanderaPlan() }] : [],
      nueva_cantidad_cuotas: this.cuotasPlanSeleccionadas(),
      valor_cuota_nuevo: this.totalCuotasPlan(),
      valor_senia_nuevo: this.totalSeniaPlan(),
      con_senia: this.conSeniaPlanSeleccionada(),
    };

    this.guardandoPlan.set(true);
    this.gestionPedidosService.modificarProductosCuotas(dto).subscribe({
      next: () => {
        this.guardandoPlan.set(false);
        this.notificaciones.success({
          title: 'Plan actualizado',
          description: 'Los productos y el plan de cuotas se modificaron correctamente.',
        });
        this.cerrarEdicionPlan();
        this.recargarPaginaActual();
      },
      error: (err: HttpErrorResponse) => {
        this.guardandoPlan.set(false);
        this.notificarErrorGuardado(err);
      },
    });
  }

  private productoPedidoAProductoCarrito(producto: ProductoPedidoDTO, cuotas: number, conSenia: boolean): ProductoCarrito {
    // Agregados guardados con su precio; los pedidos viejos solo los tienen en la descripción (se toma el precio del catálogo)
    const guardados = producto.agregados ?? [];
    let agregados: number[];
    let preciosAgregados: Record<number, number>;
    if (guardados.length)
    {
      agregados = guardados.map((agregado) => agregado.id_agregado);
      preciosAgregados = Object.fromEntries(guardados.map((agregado) => [agregado.id_agregado, Number(agregado.precio)]));
    }
    else
    {
      const [, ...nombresExtras] = producto.descripcion.split(' · Agregado: ');
      agregados = this.agregadosIndividuales()
        .filter((extra) => nombresExtras.includes(extra.agregado))
        .map((extra) => extra.id);
      preciosAgregados = this.preciosAgregados(agregados);
    }

    return {
      idProducto: producto.id_producto_original,
      nombre: this.nombreProducto(producto.id_producto_original),
      descripcion: producto.descripcion,
      cantidad: producto.cantidad,
      cuotas,
      conSenia,
      valorSenia: producto.valor_senia,
      valorCuota: producto.valor_cuota,
      agregados,
      preciosAgregados,
      precioManual: producto.precio_manual ?? null,
    };
  }

  // Precio cobrado de cada agregado individual: el guardado (previos) o, si se agrega ahora, el del catálogo
  private preciosAgregados(ids: number[], previos: Record<number, number> = {}): Record<number, number>
  {
    const precios: Record<number, number> = {};
    for (const id of ids)
    {
      precios[id] = previos[id] ?? Number(this.agregadosIndividuales().find((agregado) => agregado.id === id)?.precio ?? 0);
    }
    return precios;
  }

  private costoAgregados(producto: { agregados: number[]; preciosAgregados: Record<number, number> }): number
  {
    return producto.agregados.reduce((total, id) => total + Number(producto.preciosAgregados[id] ?? 0), 0);
  }

  private agregadosAPost(producto: ProductoCarrito): AgregadoProductoPedidoDTO[]
  {
    return producto.agregados.map((id) => ({
      id_agregado: id,
      agregado: this.agregadosIndividuales().find((agregado) => agregado.id === id)?.agregado ?? '',
      precio: Number(producto.preciosAgregados[id] ?? 0),
    }));
  }

}
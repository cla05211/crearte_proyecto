import { BadRequestException, ConflictException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { InsertarConsultaDto } from './dto/InsertarConsultaDto.dto';
import { ConsultaResponseDTO, ConsultasDiaLaboralDTO } from './dto/ConsultaResponse.dto';
import { ConsultaAsignadaResponseDTO } from './dto/ConsultaAsignadaResponse.dto';
import { ModificarVendedora } from './dto/ModficarVendedora.dto';
import { ConsultasPorZonaDTO, ConsultasZonaNivelDTO, EstadisticasConsultasDTO, SerieMensualDTO } from './dto/EstadisticasConsultas.dto';
import { ExcelService } from '../reportes/excel/excel.service';
import { ColumnaExcelDTO } from '../reportes/excel/dto/columnaExcel.dto';
import { HojaExcelDTO } from '../reportes/excel/dto/hojaExcel.dto';
import { anioArgentina, anioOActual, hoyArgentina } from '../common/fechas';
import { ConsultaPorAsignarDTO, OpcionVendedoraDTO, PorAsignarResponseDTO, VendedoraCupoDTO } from './dto/PorAsignar.dto';
import { Database } from '../types/supabase';

type CriteriosVendedora = Database['public']['Tables']['criterios_vendedoras']['Row'];

const PROVINCIAS_AMBA = ['Buenos Aires', 'Ciudad Autónoma de Buenos Aires', 'CABA'];
// La vendedora 2 solo atiende consultas de 60 egresados o más (igual que en asignar_consulta)
const ID_VENDEDORA_MAS_60 = 2;
const HORA_INICIO_HABIL = 9;

const NIVELES_CONSULTA = ['jardin', 'primaria', 'secundaria'] as const;
const NIVELES_CON_ZONA = ['primaria', 'secundaria'] as const;   // jardín no se desglosa por zona
const ZONAS_CONSULTA = ['zona_sur', 'interior', 'otros'] as const;

// Para el Excel de estadísticas (mismos textos que la pantalla)
const MESES_EXCEL = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const NOMBRE_NIVEL: Record<string, string> = { jardin: 'Jardín', primaria: 'Primaria', secundaria: 'Secundaria' };
const NOMBRE_ZONA: Record<string, string> = { zona_sur: 'Zona sur', interior: 'Interior', otros: 'Otros' };
const PALABRAS_EN_MINUSCULA = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e']);

// Filas que devuelve la función estadisticas_consultas
type FilaConteoMensual = { mes: number; cantidad: number };
type FilaConsultaZona = FilaConteoMensual & { zona: string; nivel: string; provincia: string; localidad: string };

type FilasEstadisticasConsultas = {
    por_vendedora: (FilaConteoMensual & { id_vendedora: number | null; vendedora: string | null })[];
    por_mes: FilaConteoMensual[];
    por_nivel: (FilaConteoMensual & { nivel: string })[];
    por_zona: FilaConsultaZona[];
    por_promo: (FilaConteoMensual & { promo: number | null })[];
};

@Injectable()
export class ConsultasService 
{
    private static readonly DIAS_LABORALES_VISIBLES = 3;

    constructor(private sb: SupabaseService, private excelService: ExcelService){}


    async agregarConsulta(dto: InsertarConsultaDto): Promise<ConsultaAsignadaResponseDTO>
    {
        this.validarConsulta(dto);

        const consultaReciente = await this.buscarConsultaReciente(dto);

        if (consultaReciente)
        {
            const vendedora = await this.traerVendedora(consultaReciente.id_vendedora);

            return {
                id_consulta: consultaReciente.id,
                id_vendedora: consultaReciente.id_vendedora,
                vendedora: vendedora.nombre,
                vendedora_wpp: vendedora.nro_wpp,
                repetida: true,
            };
        }

        const { data, error } = await this.sb.supabase
            .rpc('asignar_consulta', {
                p_nombre: dto.nombre.trim(),
                p_colegio: dto.colegio.trim(),
                p_localidad: dto.localidad.trim(),
                p_provincia: dto.provincia,
                p_modalidad: dto.modalidad ?? null,
                p_nivel: dto.nivel,
                p_cantidad_egresados: dto.cantidad_egresados,
                p_promo: dto.promo,
                p_nro_wpp: dto.nro_wpp.trim(),
                p_zona_sur: dto.zona_sur ?? false,
                p_origen: dto.origen ?? null,
            } as any)
            .single<{ id_consulta: number; id_vendedora: number | null }>();

        if (error)
        {
            if (error.message.includes('PROMO_INVALIDA'))
            {
                throw new BadRequestException('La promo tiene que ser de este año o del siguiente.');
            }
            throw new InternalServerErrorException(error.message);
        }

        const vendedora = await this.traerVendedora(data.id_vendedora);

        return {
            id_consulta: data.id_consulta,
            id_vendedora: data.id_vendedora,
            vendedora: vendedora.nombre,
            vendedora_wpp: vendedora.nro_wpp,
            repetida: false,
        };
    }

    // Busca si el mismo número ya consultó por el mismo colegio/promo/nivel en el último mes.
    // Incluye las que quedaron sin vendedora (excedentes / fuera de horario): así no se guardan duplicadas.
    private async buscarConsultaReciente(dto: InsertarConsultaDto): Promise<{ id: number; id_vendedora: number | null } | null>
    {
        const digitos = dto.nro_wpp.replace(/\D/g, '');

        if (digitos.length < 6)
        {
            return null;
        }

        const haceUnMes = new Date();
        haceUnMes.setMonth(haceUnMes.getMonth() - 1);

        const { data, error } = await this.sb.supabase
            .from('consultas')
            .select('id, id_vendedora')
            .ilike('nro_wpp_digitos', `%${digitos.slice(-8)}%`)
            .ilike('colegio', this.escaparComodines(dto.colegio.trim()))
            .eq('promo', Number(dto.promo))
            .eq('nivel', dto.nivel)
            .gte('created_at', haceUnMes.toISOString())
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data ? { id: data.id, id_vendedora: data.id_vendedora ?? null } : null;
    }

    private async traerVendedora(idVendedora: number | null): Promise<{ nombre: string | null; nro_wpp: string | null }>
    {
        if (!idVendedora)
        {
            return { nombre: null, nro_wpp: null };
        }

        const [{ data: usuario }, { data: criterios }] = await Promise.all([
            this.sb.supabase.from('usuarios').select('nombre, apellido').eq('id', idVendedora).maybeSingle(),
            this.sb.supabase.from('criterios_vendedoras').select('*').eq('id_vendedora', idVendedora).maybeSingle(),
        ]);

        return {
            nombre: usuario ? `${usuario.nombre ?? ''} ${usuario.apellido ?? ''}`.trim() : null,
            nro_wpp: (criterios as any)?.nro_wpp ?? null,
        };
    }

    private escaparComodines(texto: string): string
    {
        return texto.replace(/[\\%_]/g, (c) => `\\${c}`);
    }

    private validarConsulta(dto: InsertarConsultaDto)
    {
        const obligatorios: (keyof InsertarConsultaDto)[] = ['nombre', 'colegio', 'localidad', 'provincia', 'nro_wpp'];

        for (const campo of obligatorios)
        {
            const valor = dto?.[campo];
            if (typeof valor !== 'string' || !valor.trim())
            {
                throw new BadRequestException(`Falta completar: ${campo}.`);
            }
        }

        if (!['jardin', 'primaria', 'secundaria'].includes(dto.nivel))
        {
            throw new BadRequestException('El nivel tiene que ser jardín, primaria o secundaria.');
        }

        if (!Number.isInteger(Number(dto.promo)))
        {
            throw new BadRequestException('La promo tiene que ser un año.');
        }

        if (!(Number(dto.cantidad_egresados) >= 18))
        {
            throw new BadRequestException('Tenemos un mínimo de 18 camperas/buzos.');
        }
    }

    async traerConsulta(idVendedora: number | null, busqueda?: string): Promise<ConsultaResponseDTO[]>
    {
        const texto = (busqueda ?? '').trim();

        if (!texto)
        {
            throw new BadRequestException('Ingresá un número, un número de consulta o un colegio para buscar.');
        }

        const esSoloNumero = /^[\d\s+#()\-]+$/.test(texto);
        const digitos = texto.replace(/\D/g, '');

        let query = this.consultaConVendedora(idVendedora);

        if (esSoloNumero && digitos.length >= 8)
        {
            query = query.ilike('nro_wpp_digitos', `%${digitos.slice(-8)}%`);
        }
        else if (esSoloNumero && digitos)
        {
            query = query.eq('id', Number(digitos));
        }
        else
        {
            query = query.ilike('colegio', `%${this.escaparComodines(texto)}%`);
        }

        return this.ejecutarYFormatear(query);
    }

    async traerConsultasDiasLaborales(idVendedora: number | null): Promise<ConsultasDiaLaboralDTO[]>
    {
        const { data: dias, error } = await this.sb.supabase
            .rpc('dias_laborales_recientes', { p_cantidad: ConsultasService.DIAS_LABORALES_VISIBLES });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        const listaDias = (dias ?? []) as string[];

        const consultas = await this.ejecutarYFormatear(
            this.consultaConVendedora(idVendedora).in('dia_laboral', listaDias)
        );

        return listaDias.map((dia) => ({
            dia_laboral: dia,
            consultas: consultas.filter((c) => c.dia_laboral === dia),
        }));
    }

    private consultaConVendedora(idVendedora: number | null)
    {
        const query = this.sb.supabase
            .from('consultas')
            .select('*, vendedora:usuarios(nombre, apellido)')
            .order('created_at', { ascending: false });

        return idVendedora === null ? query : query.eq('id_vendedora', idVendedora);
    }

    private async ejecutarYFormatear(query: PromiseLike<{ data: any[] | null; error: { message: string } | null }>): Promise<ConsultaResponseDTO[]>
    {
        const { data, error } = await query;

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return (data ?? []).map((fila: any) => ({
            id: fila.id,
            created_at: fila.created_at,
            dia_laboral: fila.dia_laboral,
            origen: fila.origen,
            nombre: fila.nombre,
            colegio: fila.colegio,
            localidad: fila.localidad,
            provincia: fila.provincia,
            modalidad: fila.modalidad,
            nivel: fila.nivel,
            cantidad_egresados: fila.cantidad_egresados,
            promo: fila.promo,
            nro_wpp: fila.nro_wpp,
            zona_sur: fila.zona_sur,
            id_vendedora: fila.id_vendedora,
            vendedora: fila.vendedora
                ? `${fila.vendedora.nombre ?? ''} ${fila.vendedora.apellido ?? ''}`.trim()
                : null,
            asignado_automatico: fila.asignado_automatico,
        }));
    }

    //Por asignar
    async traerPorAsignar(): Promise<PorAsignarResponseDTO>
    {
        const { data: diaLaboral, error: errorDia } = await this.sb.supabase
            .rpc('dia_laboral', { p_momento: new Date().toISOString() });

        if (errorDia)
        {
            throw new InternalServerErrorException(errorDia.message);
        }

        const dia = diaLaboral as string;

        const [vendedoras, consultas] = await Promise.all([
            this.traerVendedorasConCupo(dia),
            this.ejecutarYFormatear(
                this.sb.supabase
                    .from('consultas')
                    .select('*, vendedora:usuarios(nombre, apellido)')
                    .is('id_vendedora', null)
                    .order('created_at', { ascending: true })
            ),
        ]);

        const conLugar = vendedoras.filter((v) => !v.vendedora.completo);
        const anio = anioArgentina();

        const consultasConOpciones: ConsultaPorAsignarDTO[] = consultas.map((consulta) => ({
            ...consulta,
            opciones: conLugar
                .map((v) => ({ v, cumple: this.cumpleCriterios(v.criterios, consulta, anio) }))
                .sort((a, b) =>
                    Number(b.cumple) - Number(a.cumple)
                    || a.v.vendedora.cantidad / a.v.vendedora.maximo - b.v.vendedora.cantidad / b.v.vendedora.maximo
                    || a.v.vendedora.nombre.localeCompare(b.v.vendedora.nombre))
                .map(({ v, cumple }): OpcionVendedoraDTO => ({ id_vendedora: v.vendedora.id_vendedora, cumple_criterios: cumple })),
        }));

        return {
            dia_laboral: dia,
            habil: this.esHorarioHabil(dia),
            vendedoras: vendedoras.map((v) => v.vendedora),
            consultas: consultasConOpciones,
        };
    }

    async asignarConsultaManual(idConsulta: number, idVendedora: number)
    {
        if (!Number.isInteger(Number(idVendedora)))
        {
            throw new BadRequestException('Elegí una vendedora.');
        }

        const { error } = await this.sb.supabase
            .rpc('asignar_consulta_manual', { p_id_consulta: idConsulta, p_id_vendedora: Number(idVendedora) });

        if (error)
        {
            if (error.message.includes('YA_ASIGNADA'))
            {
                throw new ConflictException('Esta consulta ya fue asignada.');
            }
            if (error.message.includes('CUPO_COMPLETO'))
            {
                throw new ConflictException('La vendedora ya completó su cupo de consultas del día.');
            }
            if (error.message.includes('VENDEDORA_NO_DISPONIBLE'))
            {
                throw new BadRequestException('La vendedora no está disponible para recibir consultas.');
            }
            throw new InternalServerErrorException(error.message);
        }
    }

    // Vendedoras disponibles con cuántas consultas tienen en el día laboral (cuentan las automáticas y las asignadas a mano)
    private async traerVendedorasConCupo(dia: string): Promise<{ criterios: CriteriosVendedora; vendedora: VendedoraCupoDTO }[]>
    {
        const { data: criterios, error } = await this.sb.supabase
            .from('criterios_vendedoras')
            .select('*')
            .eq('disponible', true)
            .gt('maximo_consultas', 0);

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        const ids = (criterios ?? []).map((c) => c.id_vendedora);

        if (!ids.length)
        {
            return [];
        }

        const [{ data: usuarios, error: errorUsuarios }, { data: delDia, error: errorDelDia }] = await Promise.all([
            this.sb.supabase.from('usuarios').select('id, nombre, apellido').in('id', ids),
            this.sb.supabase.from('consultas').select('id_vendedora').eq('dia_laboral', dia).in('id_vendedora', ids),
        ]);

        if (errorUsuarios || errorDelDia)
        {
            throw new InternalServerErrorException((errorUsuarios ?? errorDelDia)!.message);
        }

        const conteo = new Map<number, number>();
        for (const fila of delDia ?? [])
        {
            conteo.set(fila.id_vendedora!, (conteo.get(fila.id_vendedora!) ?? 0) + 1);
        }

        return (criterios ?? [])
            .map((c) =>
            {
                const usuario = (usuarios ?? []).find((u) => u.id === c.id_vendedora);
                const cantidad = conteo.get(c.id_vendedora) ?? 0;
                return {
                    criterios: c,
                    vendedora: {
                        id_vendedora: c.id_vendedora,
                        nombre: usuario ? `${usuario.nombre ?? ''} ${usuario.apellido ?? ''}`.trim() : `Vendedora ${c.id_vendedora}`,
                        cantidad,
                        maximo: c.maximo_consultas,
                        completo: cantidad >= c.maximo_consultas,
                    },
                };
            })
            .sort((a, b) => a.vendedora.nombre.localeCompare(b.vendedora.nombre));
    }

    // Mismos criterios que asignar_consulta (si cambian allá, cambiarlos acá)
    private cumpleCriterios(c: CriteriosVendedora, consulta: ConsultaResponseDTO, anio: number): boolean
    {
        const mas60 = (consulta.cantidad_egresados ?? 0) >= 60;

        if (c.id_vendedora === ID_VENDEDORA_MAS_60)
        {
            return mas60;
        }

        if (mas60 && !c.puede_mas_60)
        {
            return false;
        }

        const promoOk = consulta.promo === anio ? c.puede_consultas_esta_promo : c.puede_consultas_promo_siguiente;
        if (!promoOk)
        {
            return false;
        }

        const zona = PROVINCIAS_AMBA.includes(consulta.provincia) ? (consulta.zona_sur ? 'zs' : 'otros') : 'int';

        switch (consulta.nivel)
        {
            case 'jardin': return c.puede_jardin;
            case 'primaria': return zona === 'zs' ? c.puede_consultas_zs_prim : zona === 'otros' ? c.puede_consultas_otros_prim : c.puede_consultas_int_prim;
            case 'secundaria': return zona === 'zs' ? c.puede_consultas_zs_sec : zona === 'otros' ? c.puede_consultas_otros_sec : c.puede_consultas_int_sec;
            default: return false;
        }
    }

    // Lunes a viernes de 9 a 17: el día laboral es hoy (dia_laboral ya corre las 17 y el fin de semana) y ya son las 9
    private esHorarioHabil(diaLaboral: string): boolean
    {
        const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
        return diaLaboral === hoyArgentina() && hora >= HORA_INICIO_HABIL;
    }

    async eliminarConsulta(idConsulta: number)
    {
        const { error } = await this.sb.supabase
            .from('consultas')
            .delete()
            .eq('id', idConsulta);

        if (error)
        {
            throw new BadRequestException(error.message);
        }
    }

    //Criterios vendedoras
    async traerCriteriosVendedora(idVendedora:number)
    {
        const {data,error} = await this.sb.supabase
        .from("criterios_vendedoras")
        .select('*')
        .eq("id_vendedora", idVendedora)
        .single();

        if (error)
        {
            throw new BadRequestException(error.message);
        }

        return data as ModificarVendedora
    }

    async modificarVendedora(dto: ModificarVendedora, idVendedora: number)
    {
        const { data, error } = await this.sb.supabase
        .from("criterios_vendedoras")
        .update(dto)
        .eq("id_vendedora", idVendedora);

        if (error)
        {
            throw new BadRequestException(error.message);
        }
    }

    //Consultas
    async traerEstadisticasConsultas(anioPedido?: number): Promise<EstadisticasConsultasDTO>
    {
        const anio = anioOActual(anioPedido);

        // Se cuenta todo en la base (estadisticas_consultas) y viene en un solo jsonb:
        // traer las consultas y contarlas acá cortaría en 1000 filas sin avisar.
        const { data, error } = await this.sb.supabase
            .rpc('estadisticas_consultas', { p_anio: anio });

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        const filas = (data ?? {}) as Partial<FilasEstadisticasConsultas>;
        const porZona = filas.por_zona ?? [];

        return {
            anio,
            total: this.serieMensual(filas.por_mes ?? []),
            por_vendedora: this.agruparEnSeries(
                filas.por_vendedora ?? [],
                (f) => String(f.id_vendedora),
                (f) => ({ id_vendedora: f.id_vendedora, vendedora: f.vendedora ?? 'Sin asignar' }),
            ).sort((a, b) => b.total - a.total),
            por_nivel: NIVELES_CONSULTA.map((nivel) => ({
                nivel,
                ...this.serieMensual((filas.por_nivel ?? []).filter((f) => f.nivel === nivel)),
            })),
            por_zona: ZONAS_CONSULTA.map((zona) => ({
                zona,
                niveles: NIVELES_CON_ZONA.map((nivel) =>
                    this.armarZonaNivel(nivel, porZona.filter((f) => f.zona === zona && f.nivel === nivel))
                ),
            })),
            por_promo: this.agruparEnSeries(
                filas.por_promo ?? [],
                (f) => String(f.promo),
                (f) => ({ promo: f.promo }),
            ).sort((a, b) => (a.promo ?? 0) - (b.promo ?? 0)),
        };
    }

    // Mismos datos que traerEstadisticasConsultas, una hoja por tabla de la pantalla
    async generarExcelEstadisticas(anioPedido?: number): Promise<{ buffer: Buffer; nombreArchivo: string }>
    {
        const datos = await this.traerEstadisticasConsultas(anioPedido);

        const hojas: HojaExcelDTO[] = [
            {
                nombre: 'Por mes y nivel',
                columnas: this.columnasMensuales([{ header: 'Nivel', key: 'nivel', width: 16 }]),
                filas: datos.por_nivel.map((n) => this.filaMensual({ nivel: NOMBRE_NIVEL[n.nivel] }, n)),
                filasResumen: [this.filaMensual({ nivel: 'Total' }, datos.total)],
            },
            {
                nombre: 'Por vendedora',
                columnas: this.columnasMensuales([{ header: 'Vendedora', key: 'vendedora', width: 24 }]),
                filas: datos.por_vendedora.map((v) => this.filaMensual({ vendedora: v.vendedora }, v)),
                filasResumen: [this.filaMensual({ vendedora: 'Total' }, datos.total)],
            },
            {
                nombre: 'Por año de egreso',
                columnas: this.columnasMensuales([{ header: 'Promo', key: 'promo', width: 14 }]),
                filas: datos.por_promo.map((p) => this.filaMensual({ promo: p.promo ? `Promo ${p.promo}` : 'Sin promo' }, p)),
                filasResumen: [this.filaMensual({ promo: 'Total' }, datos.total)],
            },
            ...datos.por_zona.map((zona) => this.hojaZona(zona)),
        ];

        const buffer = await this.excelService.generarExcelVariasHojas(hojas);
        return { buffer, nombreArchivo: `Estadisticas consultas ${datos.anio}.xlsx` };
    }

    // Una fila por nivel + provincia + localidad (plano, para poder filtrar en Excel).
    // Al final, el total de cada nivel y el de la zona.
    private hojaZona(zona: ConsultasPorZonaDTO): HojaExcelDTO
    {
        const filas = zona.niveles.flatMap((n) =>
            n.provincias.flatMap((p) =>
                p.localidades.map((l) => this.filaMensual({
                    nivel: NOMBRE_NIVEL[n.nivel],
                    provincia: p.provincia,
                    localidad: this.capitalizar(l.localidad),
                }, l)),
            ),
        );

        const totalZona = this.serieMensual(zona.niveles.flatMap((n) => n.meses.map((cantidad, i) => ({ mes: i + 1, cantidad }))));

        return {
            nombre: NOMBRE_ZONA[zona.zona],
            columnas: this.columnasMensuales([
                { header: 'Nivel', key: 'nivel', width: 14 },
                { header: 'Provincia', key: 'provincia', width: 22 },
                { header: 'Localidad', key: 'localidad', width: 26 },
            ]),
            filas,
            filasResumen: [
                ...zona.niveles.map((n) => this.filaMensual({ nivel: `Total ${NOMBRE_NIVEL[n.nivel].toLowerCase()}` }, n)),
                this.filaMensual({ nivel: `Total ${NOMBRE_ZONA[zona.zona].toLowerCase()}` }, totalZona),
            ],
        };
    }

    // Columnas de etiqueta + una por mes + total del año
    private columnasMensuales(etiquetas: ColumnaExcelDTO[]): ColumnaExcelDTO[]
    {
        return [
            ...etiquetas,
            ...MESES_EXCEL.map((mes, i) => ({ header: mes, key: `mes_${i + 1}`, width: 7 })),
            { header: 'Total', key: 'total', width: 9 },
        ];
    }

    private filaMensual(etiquetas: Record<string, string>, serie: SerieMensualDTO): Record<string, string | number>
    {
        const fila: Record<string, string | number> = { ...etiquetas, total: serie.total };
        serie.meses.forEach((cantidad, i) => (fila[`mes_${i + 1}`] = cantidad));
        return fila;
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

    // Un nivel dentro de una zona: total + desglose provincia > localidad
    private armarZonaNivel(nivel: 'primaria' | 'secundaria', filas: FilaConsultaZona[]): ConsultasZonaNivelDTO
    {
        const provincias = this.agruparEnSeries(filas, (f) => f.provincia, (f) => ({ provincia: f.provincia }))
            .sort((a, b) => b.total - a.total)
            .map((provincia) => ({
                ...provincia,
                localidades: this.agruparEnSeries(
                    filas.filter((f) => f.provincia === provincia.provincia),
                    (f) => f.localidad,
                    (f) => ({ localidad: f.localidad }),
                ).sort((a, b) => b.total - a.total),
            }));

        return { nivel, ...this.serieMensual(filas), provincias };
    }

    // Agrupa filas {mes, cantidad} por una clave y arma la serie de 12 meses de cada grupo
    private agruparEnSeries<F extends FilaConteoMensual, D extends object>(
        filas: F[],
        clave: (fila: F) => string,
        datos: (fila: F) => D,
    ): (D & SerieMensualDTO)[]
    {
        const grupos = new Map<string, D & SerieMensualDTO>();

        for (const fila of filas)
        {
            const k = clave(fila);
            let grupo = grupos.get(k);

            if (!grupo)
            {
                grupo = { ...datos(fila), meses: Array(12).fill(0), total: 0 };
                grupos.set(k, grupo);
            }

            grupo.meses[fila.mes - 1] += fila.cantidad;
            grupo.total += fila.cantidad;
        }

        return [...grupos.values()];
    }

    // Suma filas {mes, cantidad} en una serie de 12 meses (los meses sin consultas quedan en 0)
    private serieMensual(filas: FilaConteoMensual[]): SerieMensualDTO
    {
        const meses: number[] = Array(12).fill(0);

        for (const fila of filas)
        {
            meses[fila.mes - 1] += fila.cantidad;
        }

        return { meses, total: meses.reduce((suma, n) => suma + n, 0) };
    }

}

import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { MovimientoCajaDTO } from './dto/movimientoCaja.dto';
import { limpiarBusqueda } from '../common/busqueda';
import { sumarEnBase } from '../common/sumar-en-base';
import { MovimientoCajaResponseDTO } from './dto/movimientoCajaResponse.dto';
import { ExcelService } from '../reportes/excel/excel.service';
import { ColumnaExcelDTO } from '../reportes/excel/dto/columnaExcel.dto';

// Supabase corta cada consulta en 1000 filas: el mes se trae en tandas de este tamaño
const TANDA_FILAS = 1000;

// Se muestra en caja pero no sale del efectivo (ver sumar_movimientos_caja): no va en el Excel
const CATEGORIA_NO_SUMA = 'Envíos Transferencia';

@Injectable()
export class MovimientosCajaService 
{
    constructor(private sb: SupabaseService, private excelService: ExcelService){}

    async crearMovimiento(dto: MovimientoCajaDTO):Promise<number>
    {
        const {data,error} = await this.sb.supabase
            .from('movimientos_caja')
            .insert(dto)
            .select('id')
            .single();

        if (error) 
        {
            throw new BadRequestException(error.message);
        }

        return data.id;
    }    

    async eliminarMovimiento(id: number):Promise<void>
    {
        const { error: errorDelete } = await this.sb.supabase
            .from('movimientos_caja')
            .delete()
            .eq('id', id);

        if (errorDelete) 
        {
            throw new InternalServerErrorException('No se pudo eliminar el movimiento');
        }
    }

    async modificarMovimiento(id: number, nuevoMovimiento: MovimientoCajaDTO)
    {
        const { error } = await this.sb.supabase
        .from('movimientos_caja')
        .update(nuevoMovimiento)
        .eq('id', id);

        if (error) 
        {
            throw new InternalServerErrorException('No se pudo eliminar el movimiento');
        }
    }

    async traerMovimientosBusqueda(rangoDesde: number, rangoHasta:number, busqueda?:string, tipo?:string, categoria?:string):Promise<MovimientoCajaResponseDTO[]>
    {
        let query = this.sb.supabase
        .from("vista_caja")
        .select(`*`)
        .order("fecha", {ascending: false,})
        .order("orden", {ascending: false,});

        if(busqueda)
        {
            query = query.or(`categoria.ilike.%${limpiarBusqueda(busqueda)}%,descripcion.ilike.%${limpiarBusqueda(busqueda)}%`);
        }

        if(tipo)
        {
            query = query.eq("tipo", tipo);
        }

        if(categoria)
        {
            query = query.eq("categoria", categoria);
        }

        const { data, error } = await query.range(rangoDesde, rangoHasta);

        if (error) 
        {
            throw new Error(error.message);
        }

        return data as MovimientoCajaResponseDTO[];
    }

    async obtenerTotalIngresos():Promise<number>
    {
        return await sumarEnBase(this.sb.supabase, 'sumar_movimientos_caja', { p_tipo: 'ingreso' });
    }

    async obtenerTotalEgresos():Promise<number>
    {
        return await sumarEnBase(this.sb.supabase, 'sumar_movimientos_caja', { p_tipo: 'egreso' });
    }

    // Resumen mensual tipo banco: saldo anterior, movimientos del mes con saldo acumulado y totales
    async generarExcelMensual(anio: number, mes: number): Promise<{ buffer: Buffer; nombreArchivo: string }>
    {
        if (!Number.isInteger(mes) || mes < 1 || mes > 12)
        {
            throw new BadRequestException('El mes tiene que estar entre 1 y 12');
        }

        if (!Number.isInteger(anio) || anio < 2000 || anio > 2100)
        {
            throw new BadRequestException('El año no es válido');
        }

        const desde = this.primerDiaDelMes(anio, mes);
        const hasta = mes === 12 ? this.primerDiaDelMes(anio + 1, 1) : this.primerDiaDelMes(anio, mes + 1);

        const saldoAnterior = await sumarEnBase(this.sb.supabase, 'saldo_caja', { p_hasta: desde });
        const movimientos = (await this.traerMovimientosEntreFechas(desde, hasta))
            .filter(movimiento => movimiento.categoria !== CATEGORIA_NO_SUMA);

        let saldo = saldoAnterior;
        let totalIngresos = 0;
        let totalEgresos = 0;

        const filas: Record<string, any>[] = [
            { fecha: this.fechaExcel(desde), categoria: '', descripcion: 'Saldo anterior', monto: null, saldo: saldoAnterior },
        ];

        for (const movimiento of movimientos)
        {
            const montoAbsoluto = Number(movimiento.monto) || 0;
            const montoConSigno = movimiento.tipo === 'egreso' ? -montoAbsoluto : montoAbsoluto;

            if (montoConSigno >= 0)
            {
                totalIngresos += montoConSigno;
            }
            else
            {
                totalEgresos += montoConSigno;
            }

            saldo += montoConSigno;

            filas.push({
                fecha: this.fechaExcel(movimiento.fecha!),
                categoria: movimiento.categoria ?? '',
                descripcion: movimiento.descripcion ?? '',
                monto: montoConSigno,
                saldo,
            });
        }

        const filasResumen = [
            { descripcion: 'Total ingresos', monto: totalIngresos },
            { descripcion: 'Total egresos', monto: totalEgresos },
            { descripcion: 'Saldo final', saldo },
        ];

        const columnas: ColumnaExcelDTO[] = [
            { header: 'Fecha', key: 'fecha', width: 14, formato: 'fecha' },
            { header: 'Categoría', key: 'categoria', width: 24 },
            { header: 'Descripción', key: 'descripcion', width: 50 },
            { header: 'Monto', key: 'monto', width: 18, formato: 'moneda' },
            { header: 'Saldo', key: 'saldo', width: 18, formato: 'moneda' },
        ];

        const periodo = `${String(mes).padStart(2, '0')}-${anio}`;
        const buffer = await this.excelService.generarExcel(`Caja ${periodo}`, columnas, filas, filasResumen);

        return { buffer, nombreArchivo: `Movimientos caja ${periodo}.xlsx` };
    }

    // Todo el período, en orden cronológico. El orden incluye id (único en la vista) para que las tandas no se pisen.
    private async traerMovimientosEntreFechas(desde: string, hasta: string): Promise<MovimientoCajaResponseDTO[]>
    {
        const movimientos: MovimientoCajaResponseDTO[] = [];
        let inicio = 0;

        while (true)
        {
            const { data, error } = await this.sb.supabase
                .from('vista_caja')
                .select('*')
                .gte('fecha', desde)
                .lt('fecha', hasta)
                .order('fecha', { ascending: true })
                .order('orden', { ascending: true })
                .order('id', { ascending: true })
                .range(inicio, inicio + TANDA_FILAS - 1);

            if (error)
            {
                throw new InternalServerErrorException('No se pudieron obtener los movimientos de caja');
            }

            movimientos.push(...(data as MovimientoCajaResponseDTO[]));

            if (data.length < TANDA_FILAS)
            {
                return movimientos;
            }

            inicio += TANDA_FILAS;
        }
    }

    private primerDiaDelMes(anio: number, mes: number): string
    {
        return `${anio}-${String(mes).padStart(2, '0')}-01`;
    }

    // Las fechas vienen como 'YYYY-MM-DD'. ExcelJS escribe las fechas en UTC, así que se arman en UTC
    // para que no se corran un día por la zona horaria del servidor.
    private fechaExcel(fecha: string): Date
    {
        const [anio, mes, dia] = fecha.slice(0, 10).split('-').map(Number);
        return new Date(Date.UTC(anio, mes - 1, dia));
    }
}

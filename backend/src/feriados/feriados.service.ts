import { BadGatewayException, BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { anioOActual } from '../common/fechas';
import { CambiarDiaResponseDTO, FeriadosAnioDTO, ImportarFeriadosResponseDTO } from './dto/Feriados.dto';

// API pública con los feriados nacionales de cada año: [{ fecha: "2026-01-01", tipo, nombre }]
const URL_FERIADOS_OFICIALES = 'https://api.argentinadatos.com/v1/feriados';
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

@Injectable()
export class FeriadosService
{
    constructor(private sb: SupabaseService) {}

    async listar(anio?: number | string): Promise<FeriadosAnioDTO>
    {
        const anioPedido = anioOActual(anio);

        const { data, error } = await this.sb.supabase
            .from('feriados')
            .select('fecha')
            .gte('fecha', `${anioPedido}-01-01`)
            .lte('fecha', `${anioPedido}-12-31`)
            .order('fecha');

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return { anio: anioPedido, fechas: (data ?? []).map((f) => f.fecha) };
    }

    // Da vuelta el estado del día: si estaba como feriado pasa a hábil, y al revés.
    // Sábados y domingos no se pueden marcar (ya son no hábiles siempre).
    async cambiarDia(fecha: string): Promise<CambiarDiaResponseDTO>
    {
        this.validarFecha(fecha);

        if (this.esFinDeSemana(fecha))
        {
            throw new BadRequestException('Los sábados y domingos ya son días no hábiles.');
        }

        const { data: borrados, error: errorBorrar } = await this.sb.supabase
            .from('feriados')
            .delete()
            .eq('fecha', fecha)
            .select('fecha');

        if (errorBorrar)
        {
            throw new InternalServerErrorException(errorBorrar.message);
        }

        if ((borrados ?? []).length > 0)
        {
            return { fecha, feriado: false };
        }

        const { error: errorInsertar } = await this.sb.supabase
            .from('feriados')
            .upsert({ fecha }, { onConflict: 'fecha', ignoreDuplicates: true });

        if (errorInsertar)
        {
            throw new InternalServerErrorException(errorInsertar.message);
        }

        return { fecha, feriado: true };
    }

    // Trae los feriados nacionales del año y guarda los que falten. No borra nada de lo que ya está.
    // Ojo: si se sacó a mano un feriado oficial (porque ese día se trabaja), importar de nuevo lo vuelve a agregar.
    async importarOficiales(anio?: number | string): Promise<ImportarFeriadosResponseDTO>
    {
        const anioPedido = anioOActual(anio);
        const oficiales = await this.traerOficiales(anioPedido);

        if (oficiales.length === 0)
        {
            return { anio: anioPedido, agregados: 0 };
        }

        const { data, error } = await this.sb.supabase
            .from('feriados')
            .upsert(oficiales.map((fecha) => ({ fecha })), { onConflict: 'fecha', ignoreDuplicates: true })
            .select('fecha');

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return { anio: anioPedido, agregados: (data ?? []).length };
    }

    private async traerOficiales(anio: number): Promise<string[]>
    {
        let respuesta: Response;

        try
        {
            respuesta = await fetch(`${URL_FERIADOS_OFICIALES}/${anio}`);
        }
        catch
        {
            throw new BadGatewayException('No se pudo conectar con la página de feriados oficiales. Probá de nuevo más tarde.');
        }

        if (respuesta.status === 404)
        {
            throw new BadRequestException(`Todavía no están publicados los feriados de ${anio}.`);
        }

        if (!respuesta.ok)
        {
            throw new BadGatewayException('La página de feriados oficiales no respondió bien. Probá de nuevo más tarde.');
        }

        const lista = (await respuesta.json()) as { fecha?: string }[];

        // Solo días de semana del año pedido (los fines de semana ya son no hábiles), sin repetidos
        const fechas = (Array.isArray(lista) ? lista : [])
            .map((f) => f?.fecha ?? '')
            .filter((fecha) => FORMATO_FECHA.test(fecha) && fecha.startsWith(`${anio}-`) && !this.esFinDeSemana(fecha));

        return [...new Set(fechas)];
    }

    private validarFecha(fecha: string)
    {
        if (typeof fecha !== 'string' || !FORMATO_FECHA.test(fecha) || Number.isNaN(Date.parse(`${fecha}T12:00:00Z`)))
        {
            throw new BadRequestException('La fecha tiene que tener el formato AAAA-MM-DD.');
        }
    }

    private esFinDeSemana(fecha: string): boolean
    {
        const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay();
        return dia === 0 || dia === 6;
    }
}

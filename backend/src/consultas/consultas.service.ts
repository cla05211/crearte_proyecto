import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { InsertarConsultaDto } from './dto/InsertarConsultaDto.dto';
import { ConsultaResponseDTO, ConsultasDiaLaboralDTO } from './dto/ConsultaResponse.dto';
import { ConsultaAsignadaResponseDTO } from './dto/ConsultaAsignadaResponse.dto';
import { ModificarVendedora } from './dto/ModficarVendedora.dto';

@Injectable()
export class ConsultasService 
{
    private static readonly DIAS_LABORALES_VISIBLES = 3;

    constructor(private sb: SupabaseService){}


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

    private async buscarConsultaReciente(dto: InsertarConsultaDto): Promise<{ id: number; id_vendedora: number } | null>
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
            .not('id_vendedora', 'is', null)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (error)
        {
            throw new InternalServerErrorException(error.message);
        }

        return data ? { id: data.id, id_vendedora: data.id_vendedora as number } : null;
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
        }));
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

}

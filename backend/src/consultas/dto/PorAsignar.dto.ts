import { ConsultaResponseDTO } from './ConsultaResponse.dto';

// Cuántas consultas tiene cada vendedora disponible en el día laboral en curso
export class VendedoraCupoDTO
{
    id_vendedora!: number;
    nombre!: string;
    cantidad!: number;
    maximo!: number;
    completo!: boolean;            // ya llegó a su máximo: no aparece entre las opciones
}

// Vendedora que se puede elegir para una consulta
export class OpcionVendedoraDTO
{
    id_vendedora!: number;
    cumple_criterios!: boolean;    // zona, nivel, promo y +60 como en la asignación automática
}

export class ConsultaPorAsignarDTO extends ConsultaResponseDTO
{
    opciones!: OpcionVendedoraDTO[];   // ordenadas: primero las que cumplen los criterios, después las menos cargadas
}

export class PorAsignarResponseDTO
{
    dia_laboral!: string;
    habil!: boolean;                   // lunes a viernes de 9 a 17 (hora argentina)
    vendedoras!: VendedoraCupoDTO[];
    consultas!: ConsultaPorAsignarDTO[];
}

export class AsignarConsultaDTO
{
    id_vendedora!: number;
}

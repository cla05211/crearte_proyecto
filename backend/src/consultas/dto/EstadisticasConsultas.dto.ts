// meses[0] = enero ... meses[11] = diciembre. total = suma del año.
export class SerieMensualDTO
{
    meses!: number[];
    total!: number;
}

export class ConsultasPorVendedoraDTO extends SerieMensualDTO
{
    id_vendedora!: number | null;   // null = consultas que quedaron sin vendedora
    vendedora!: string;
}

export class ConsultasPorNivelDTO extends SerieMensualDTO
{
    nivel!: 'jardin' | 'primaria' | 'secundaria';
}

export class ConsultasPorLocalidadDTO extends SerieMensualDTO
{
    localidad!: string;   // en minúscula y sin tildes: la mayúscula la pone el front
}

export class ConsultasPorProvinciaDTO extends SerieMensualDTO
{
    provincia!: string;
    localidades!: ConsultasPorLocalidadDTO[];
}

export class ConsultasZonaNivelDTO extends SerieMensualDTO
{
    nivel!: 'primaria' | 'secundaria';
    provincias!: ConsultasPorProvinciaDTO[];
}

export class ConsultasPorZonaDTO
{
    zona!: 'zona_sur' | 'interior' | 'otros';
    niveles!: ConsultasZonaNivelDTO[];
}

export class ConsultasPorPromoDTO extends SerieMensualDTO
{
    promo!: number | null;
}

export class EstadisticasConsultasDTO
{
    anio!: number;
    total!: SerieMensualDTO;
    por_vendedora!: ConsultasPorVendedoraDTO[];
    por_nivel!: ConsultasPorNivelDTO[];
    por_zona!: ConsultasPorZonaDTO[];
    por_promo!: ConsultasPorPromoDTO[];
}

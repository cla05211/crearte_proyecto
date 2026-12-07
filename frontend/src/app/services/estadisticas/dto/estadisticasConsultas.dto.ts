// Misma forma que EstadisticasConsultasDTO del back (GET /consultas/estadisticas).
// meses[0] = enero ... meses[11] = diciembre. total = suma del año.
export interface SerieMensualDTO
{
    meses: number[];
    total: number;
}

export interface ConsultasPorVendedoraDTO extends SerieMensualDTO
{
    id_vendedora: number | null;   // null = consultas que quedaron sin vendedora
    vendedora: string;
}

export interface ConsultasPorNivelDTO extends SerieMensualDTO
{
    nivel: 'jardin' | 'primaria' | 'secundaria';
}

export interface ConsultasPorLocalidadDTO extends SerieMensualDTO
{
    localidad: string;   // viene en minúscula y sin tildes
}

export interface ConsultasPorProvinciaDTO extends SerieMensualDTO
{
    provincia: string;
    localidades: ConsultasPorLocalidadDTO[];
}

export interface ConsultasZonaNivelDTO extends SerieMensualDTO
{
    nivel: 'primaria' | 'secundaria';
    provincias: ConsultasPorProvinciaDTO[];
}

export interface ConsultasPorZonaDTO
{
    zona: 'zona_sur' | 'interior' | 'otros';
    niveles: ConsultasZonaNivelDTO[];
}

export interface ConsultasPorPromoDTO extends SerieMensualDTO
{
    promo: number | null;
}

export interface EstadisticasConsultasDTO
{
    anio: number;
    total: SerieMensualDTO;
    por_vendedora: ConsultasPorVendedoraDTO[];
    por_nivel: ConsultasPorNivelDTO[];
    por_zona: ConsultasPorZonaDTO[];
    por_promo: ConsultasPorPromoDTO[];
}

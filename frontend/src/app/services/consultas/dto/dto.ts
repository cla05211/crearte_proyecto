export type OrigenConsulta = 'whatsapp' | 'instagram' | 'facebook' | 'tiktok' | 'otro';

export interface NuevaConsultaDTO
{
    origen?: OrigenConsulta;
    nombre: string;
    colegio: string;
    localidad: string;
    provincia: string;
    modalidad: string;
    nivel: 'jardin' | 'primaria' | 'secundaria';
    cantidad_egresados: number;
    promo: number;
    nro_wpp: string;
    zona_sur: boolean;
}

export interface ConsultaAsignadaDTO
{
    id_consulta: number;
    id_vendedora: number | null;
    vendedora: string | null;
    vendedora_wpp: string | null;
    repetida: boolean;
}

// Una consulta tal como la ven los empleados en la página de Consultas
export interface ConsultaDTO
{
    id: number;                 // número de consulta (#482)
    created_at: string;
    dia_laboral: string;
    origen: OrigenConsulta | null;
    nombre: string;
    colegio: string;
    localidad: string;
    provincia: string;
    modalidad: string | null;
    nivel: 'jardin' | 'primaria' | 'secundaria';
    cantidad_egresados: number | null;
    promo: number | null;
    nro_wpp: string;
    zona_sur: boolean;
    id_vendedora: number | null;
    vendedora: string | null;
    asignado_automatico: boolean;   // false = entró como excedente y la asignó un supervisor
}

export interface ConsultasDiaLaboralDTO
{
    dia_laboral: string;
    consultas: ConsultaDTO[];
}

// ---- Por asignar ----
export interface VendedoraCupoDTO
{
    id_vendedora: number;
    nombre: string;
    cantidad: number;       // consultas en el día laboral en curso
    maximo: number;
    completo: boolean;
}

export interface OpcionVendedoraDTO
{
    id_vendedora: number;
    cumple_criterios: boolean;
}

export interface ConsultaPorAsignarDTO extends ConsultaDTO
{
    opciones: OpcionVendedoraDTO[];   // vendedoras con lugar, primero las que cumplen los criterios
}

export interface PorAsignarDTO
{
    dia_laboral: string;
    habil: boolean;
    vendedoras: VendedoraCupoDTO[];
    consultas: ConsultaPorAsignarDTO[];
}

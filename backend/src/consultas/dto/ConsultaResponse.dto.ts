export class ConsultaResponseDTO
{
    id!: number;                       // también es el código de consulta (#482)
    created_at!: string;
    dia_laboral!: string;
    origen!: 'whatsapp' | 'instagram' | 'facebook' | 'tiktok' | 'otro' | null;
    nombre!: string;
    colegio!: string;
    localidad!: string;
    provincia!: string;
    modalidad!: string | null;
    nivel!: 'jardin' | 'primaria' | 'secundaria';
    cantidad_egresados!: number | null;
    promo!: number | null;
    nro_wpp!: string;                  // tal cual lo escribió el cliente
    zona_sur!: boolean;
    id_vendedora!: number | null;      // null = no había ninguna vendedora disponible
    vendedora!: string | null;         // nombre y apellido de la vendedora asignada
    asignado_automatico!: boolean;     // false = entró como excedente (sin cupo o fuera de horario) y se asignó a mano
}

export class ConsultasDiaLaboralDTO
{
    dia_laboral!: string;
    consultas!: ConsultaResponseDTO[];
}

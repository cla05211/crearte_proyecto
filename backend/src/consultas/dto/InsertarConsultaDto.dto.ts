// Lo que manda el formulario público. La vendedora no viene acá: la asigna la RPC asignar_consulta.
export class InsertarConsultaDto
{
    origen?: 'whatsapp' | 'instagram' | 'facebook' | 'tiktok' | 'otro';
    nombre!: string;
    colegio!: string;
    localidad!: string;
    provincia!: string;
    modalidad?: string;
    nivel!: 'jardin' | 'primaria' | 'secundaria';
    cantidad_egresados!: number;
    promo!: number;
    nro_wpp!: string;   // se guarda tal cual lo escribe el cliente
    zona_sur!: boolean;
}

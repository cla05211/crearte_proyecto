export class GrupoDTO
{
    id_colegio!: number;
    orientacion!: string | null;
    turno!: string | null;
    nivel!: string | null;
    promo!: number | null;
    cantidad_egresados!: number | null;
    fecha_venta?: string;
}
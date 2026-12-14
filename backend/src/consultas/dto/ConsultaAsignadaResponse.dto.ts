// Lo que devuelve el POST del formulario: el código de la consulta y a quién se asignó.
export class ConsultaAsignadaResponseDTO
{
    id_consulta!: number;          // código de consulta (#482)
    id_vendedora!: number | null;  // null = no había ninguna vendedora disponible
    vendedora!: string | null;     // nombre y apellido de la vendedora
    vendedora_wpp!: string | null; // WhatsApp de la vendedora (5491123456789), para el botón wa.me
    repetida!: boolean;            // true = el número ya había consultado en el último mes: no se guardó una consulta nueva (misma vendedora, o sigue sin asignar)
}

// Feriados (y días no laborables de la empresa) de un año: lista de fechas "YYYY-MM-DD"
export class FeriadosAnioDTO
{
    anio!: number;
    fechas!: string[];
}

// Resultado de marcar/desmarcar un día en el calendario
export class CambiarDiaResponseDTO
{
    fecha!: string;
    feriado!: boolean;   // true = quedó como no hábil; false = quedó como hábil
}

// Resultado de importar los feriados oficiales
export class ImportarFeriadosResponseDTO
{
    anio!: number;
    agregados!: number;  // cuántas fechas nuevas se guardaron (las que ya estaban no se cuentan)
}

import { ColumnaExcelDTO } from './columnaExcel.dto';

// Una hoja del libro: para Excels con varias tablas (ej. estadísticas de consultas)
export class HojaExcelDTO
{
    nombre!: string;
    columnas!: ColumnaExcelDTO[];
    filas!: Record<string, any>[];
    filasResumen?: Record<string, any>[];
}

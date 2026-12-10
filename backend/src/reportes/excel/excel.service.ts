import { Injectable, BadRequestException } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { ColumnaExcelDTO } from './dto/columnaExcel.dto';
import { HojaExcelDTO } from './dto/hojaExcel.dto';
 
const FORMATOS_NUMERICOS: Record<string, string> = {
    numero: '#,##0.##',
    moneda: '"$" #,##0.00',
    fecha: 'dd/mm/yyyy',
};
 
@Injectable()
export class ExcelService
{

    // filasResumen (opcional): van al final, después de una fila vacía y en negrita (ej. totales).
    // Quedan fuera del autofiltro porque la fila vacía corta el rango.
    async generarExcel(nombreHoja: string, columnas: ColumnaExcelDTO[], filas: Record<string, any>[], filasResumen: Record<string, any>[] = []): Promise<Buffer>
    {
        return this.generarExcelVariasHojas([{ nombre: nombreHoja, columnas, filas, filasResumen }]);
    }

    // Un libro con una hoja por tabla. Cada hoja funciona igual que generarExcel.
    async generarExcelVariasHojas(hojas: HojaExcelDTO[]): Promise<Buffer>
    {
        if (!hojas || hojas.length === 0)
        {
            throw new BadRequestException('Se necesita al menos una hoja para generar el Excel');
        }

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'CREARTE';
        workbook.created = new Date();

        hojas.forEach((hoja, i) => this.agregarHoja(workbook, hoja, `Hoja ${i + 1}`));

        const buffer = await workbook.xlsx.writeBuffer();
        return Buffer.from(buffer);
    }

    private agregarHoja(workbook: ExcelJS.Workbook, { nombre, columnas, filas, filasResumen = [] }: HojaExcelDTO, nombrePorDefecto: string): void
    {
        if (!columnas || columnas.length === 0)
        {
            throw new BadRequestException('Se necesita al menos una columna para generar el Excel');
        }

        const hoja = workbook.addWorksheet(nombre || nombrePorDefecto);

        hoja.columns = columnas.map(columna => ({
            header: columna.header,
            key: columna.key,
            width: columna.width ?? 20,
            style: columna.formato && FORMATOS_NUMERICOS[columna.formato]
                ? { numFmt: FORMATOS_NUMERICOS[columna.formato] }
                : undefined,
        }));

        const filaHeader = hoja.getRow(1);
        filaHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        filaHeader.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF434343' },
        };
        filaHeader.alignment = { vertical: 'middle', horizontal: 'center' };
        filaHeader.height = 22;

        filas.forEach(fila => hoja.addRow(fila));

        hoja.autoFilter = {
            from: { row: 1, column: 1 },
            to: { row: 1, column: columnas.length },
        };

        if (filasResumen.length > 0)
        {
            hoja.addRow([]);
            filasResumen.forEach(fila => {
                const filaAgregada = hoja.addRow(fila);
                filaAgregada.font = { bold: true };
            });
        }

        hoja.eachRow(fila => {
            fila.eachCell(celda => {
                celda.border = {
                    top: { style: 'thin', color: { argb: 'FFD9D9D9' } },
                    left: { style: 'thin', color: { argb: 'FFD9D9D9' } },
                    bottom: { style: 'thin', color: { argb: 'FFD9D9D9' } },
                    right: { style: 'thin', color: { argb: 'FFD9D9D9' } },
                };
            });
        });
    }
}
 
import { Injectable, Logger } from '@nestjs/common';
import * as path from 'path';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { GenerarReciboDTO } from './dto/generarRecibo.dto';
import { GenerarContratoDTO } from './dto/generarContrato.dto';
import { GenerarResumenTallesDTO } from './dto/generarResumenTalles.dto';
import { numeroALetras } from '../excel/nroALetras.util';
import * as fs from 'fs'

// Formatea un monto en pesos con el criterio local (2 decimales, separador es-AR).
const formatearMonto = (monto?: number) =>
    (monto ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// "1er", "2da", "3er"... tal como se usan históricamente en los contratos de Crearte.
const ORDINALES_CUOTA = ['1er', '2da', '3er', '4ta', '5ta', '6ta', '7ma', '8va', '9na', '10ma'];
const ordinalCuota = (n: number) => ORDINALES_CUOTA[n - 1] ?? `${n}°`;

// Cantidad de cuotas en letras para el plan de cuotas iguales ("Tres cuotas iguales de...")
const CANTIDADES_EN_LETRAS = ['Una', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez', 'Once', 'Doce'];
const cantidadEnLetras = (n: number) => CANTIDADES_EN_LETRAS[n - 1] ?? String(n);

// Une una lista de strings en formato "a, b y c".
const unirConY = (items: string[]) =>
{
    if (items.length === 0) return '';
    if (items.length === 1) return items[0];
    return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;
};
 
// Datos fijos de la empresa, tal como figuran en el membrete del recibo.
const EMPRESA = {
    nombre: 'CREARTE',
    lema: 'Buzos de egresados',
    responsable: 'de Adrián Alejandro Coassini',
    direccion: 'Alvear 123 Of. 8',
    localidad: 'B1832BVC - Lomas de Zamora, Provincia de Buenos Aires',
    telefono: 'Tel. 4243-4205',
    cuit: 'C.U.I.T.: 23-18380631-9',
    ingresosBrutos: 'INGR. BRUTOS CM: 902-2318380631-9',
    inicioActividades: 'Fecha de Inicio de Actividades: 11/2002',
    condicionIva: 'I.V.A. RESPONSABLE INSCRIPTO',
};
 
const LEYENDA_SENIA =
    'SEÑA: SE DEJA EXPRESA CONSTANCIA DE QUE, ANTE EL INGRESO DE LA SEÑA, LA EMPRESA YA COMIENZA A GENERAR COSTOS Y GASTOS, ES POR ELLO QUE, ' +
    'ANTE EL ARREPENTIMIENTO TRANSCURRIDOS LOS 15 DIAS, SE LE RECONOCERÁ Y DEVOLVERÁ EL 50% DE LO ABONADO OPORTUNAMENTE EN CONCEPTO ' +
    'DE SEÑA, Y TRANSCURRIDOS LOS 30 DIAS, NO SE HARA EFECTIVA NINGUNA DEVOLUCION. - (Art.1059 c.c. "La entrega de señal o arras se interpreta como ' +
    'confirmatoria del acto, excepto que las partes convengan la facultad de arrepentirse; en tal caso, quien entregó la señal la pierde en beneficio de la otra, y quien la ' +
    'recibió, debe restituirla doblada…").-'

// Color institucional de Crearte, tomado del design-system del front (--color-primary-700).
const COLOR_MARCA = '#690446';
const COLOR_MARCA_SUAVE = '#FBEFF5';
const COLOR_GRIS_SUAVE = '#F4F4F5';
// Cartel de prendas sin nombre en el resumen de talles
const COLOR_SIN_NOMBRE = '#E5202B';

// Alto reservado arriba de cada hoja del resumen de talles para el encabezado repetido
// (logo + título + datos del colegio). Si se agregan filas a los datos del colegio, hay que agrandarlo.
const MARGEN_SUPERIOR_RESUMEN_TALLES = 195;

// Leyenda previa a la firma de la planilla de talles: depende de si el pedido tiene muestras físicas o usa el video tutorial
const COLOR_LEYENDA_FIRMA_TALLES = '#C62828';
const LEYENDA_FIRMA_TALLES_MUESTRAS =
    'Dejo constancia de que todos los talles consignados en esta planilla, correspondientes a cada egresado, fueron determinados exclusivamente mediante la prueba de las muestras proporcionadas por la empresa. Se deja expresamente aclarado que ninguna medida fue tomada de otra fuente y que cada egresado se probó las prendas con la debida atención y dedicación, a fin de garantizar la correcta elección de su talle.';
const LEYENDA_FIRMA_TALLES_TUTORIAL =
    'Dejo constancia de que todos los talles consignados en esta planilla, correspondientes a cada egresado, fueron determinados exclusivamente siguiendo las indicaciones del video tutorial y la tabla de medidas proporcionados por la empresa. Se deja expresamente aclarado que las medidas fueron tomadas siguiendo dicho procedimiento y que no se utilizaron referencias ni medidas de otras fuentes, procurando en todos los casos realizar el proceso con la debida atención y precisión para garantizar la correcta elección de cada talle.';

const logoPath = path.join(__dirname, '..', 'assets', 'logo-crearte.png');
 
@Injectable()
export class PdfService
{
    private readonly logger = new Logger(PdfService.name);
    private printer: any;
    private logoBase64: string;
    private firmaAdrianBase64: string;

    constructor()
    {
        const PdfPrinter = require('pdfmake');
        // Las fuentes están copiadas en src/assets/fonts y cada ruta se escribe completa con __dirname:
        // así Vercel detecta los archivos al armar la función y los incluye (si se arman con variables, no los ve).
        // Roboto es la fuente por defecto de pdfmake (copiada de node_modules/pdfmake/build/fonts/Roboto).
        const carpetaFuentes = path.join(__dirname, '..', '..', 'assets', 'fonts');
        // Fuente oficial de bordado (la misma tipografía con la que se bordan las prendas), usada
        // solo para las inscripciones/nombres en el PDF de resumen de talles.
        const rutaFuenteBordado = path.join(__dirname, '..', '..', 'assets', 'fonts', 'College-Block.otf');
 
        PdfPrinter.fonts = {
            Roboto: {
                normal: path.join(__dirname, '..', '..', 'assets', 'fonts', 'Roboto', 'Roboto-Regular.ttf'),
                bold: path.join(__dirname, '..', '..', 'assets', 'fonts', 'Roboto', 'Roboto-Medium.ttf'),
                italics: path.join(__dirname, '..', '..', 'assets', 'fonts', 'Roboto', 'Roboto-Italic.ttf'),
                bolditalics: path.join(__dirname, '..', '..', 'assets', 'fonts', 'Roboto', 'Roboto-MediumItalic.ttf'),
            },
            CollegeBlock: {
                normal: rutaFuenteBordado,
                bold: rutaFuenteBordado,
                italics: rutaFuenteBordado,
                bolditalics: rutaFuenteBordado,
            },
        };
        PdfPrinter.setLocalAccessPolicy((rutaArchivo: string) => rutaArchivo.startsWith(carpetaFuentes));
 
        this.printer = PdfPrinter;
        this.logoBase64 = fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'logo-crearte.png')).toString('base64');
        this.firmaAdrianBase64 = fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'firma-adrian.png')).toString('base64');
    }
 
    async generarReciboPago(dto: GenerarReciboDTO): Promise<Buffer>
    {
        try
        {
            const montoFormateado = dto.importe.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            const montoEnLetras = numeroALetras(dto.importe);
            const nombrePadre = dto.nombrePadre.charAt(0).toUpperCase() + dto.nombrePadre.slice(1).toLowerCase();
            const apellidoPadre = dto.apellidoPadre.charAt(0).toUpperCase() + dto.apellidoPadre.slice(1).toLowerCase();
            const MARGIN_X = 45;
            const CONTENT_WIDTH = 515;

            //Lineas de abajo
            const COL_LABEL_WIDTH = 405; // CONTENT_WIDTH (515) - COL_VALUE_WIDTH (80)
            const COL_VALUE_WIDTH = 90;
 
            const docDefinition: TDocumentDefinitions = {
                pageSize: 'A4',
                pageMargins: [45, 40, 40, 10], // dejamos más aire abajo para el bloque fijo
                defaultStyle: { font: 'Roboto', fontSize: 9 },
                images: { logoCrearte: `data:image/png;base64,${this.logoBase64}` },
                content: [
                    // Recuadro general que enmarca toda la hoja
                    {
                        canvas: [
                        {
                            type: 'rect',
                            x: 0,
                            y: 0,
                            w: 525,
                            h: 755,
                            lineWidth: 1,
                            lineColor: '#000000',
                        },],
                        absolutePosition: { x: 40, y: 30 },
                    },
                    // Encabezado: datos de la empresa + N° de recibo
                    {
                        columns: [
                            {
                                width: '60%',
                                stack: [
                                    { image: 'logoCrearte', width: 120, margin: [0, 0, 0, 6] },
                                    { text: EMPRESA.lema, fontSize: 9, italics: true, margin: [0, -2, 0, 4] },
                                    { text: EMPRESA.responsable, fontSize: 8 },
                                    { text: EMPRESA.direccion, fontSize: 8 },
                                    { text: EMPRESA.localidad, fontSize: 8 },
                                    { text: EMPRESA.telefono, fontSize: 8 },
                                    { text: EMPRESA.condicionIva, fontSize: 8, bold: true, margin: [0, 4, 0, 0] },
                                ],
                            },
                            {
                                width: '40%',
                                stack: [
                                    {
                                        table: { widths: ['*'], body: [[{ text: 'RECIBO', alignment: 'right', bold: true, fontSize: 12 }]] },
                                        layout: 'noBorders',
                                    },
                                    { text: `N° ${dto.numero}`, alignment: 'right', bold: true, fontSize: 11, margin: [0, 4, 0, 2] },
                                    { text: `FECHA ${dto.fecha}`, alignment: 'right', fontSize: 9 },
                                    { text: EMPRESA.cuit, alignment: 'right', fontSize: 7, margin: [0, 8, 0, 0] },
                                    { text: EMPRESA.ingresosBrutos, alignment: 'right', fontSize: 7 },
                                    { text: EMPRESA.inicioActividades, alignment: 'right', fontSize: 7 },
                                ],
                            },
                        ],
                    },
                    { canvas: [{ type: 'line' as const, x1: 0, y1: 10, x2: 515, y2: 10, lineWidth: 1, lineColor: '#000000' }] },
 
                    // Datos del cliente
                    {                        
                        margin: [0, 15, 0, 15],
                        stack: [
                            { text: [{ text: 'Colegio: ', bold: true }, dto.clienteNombre] },
                            { text: [{ text: 'Localidad: ', bold: true }, dto.localidad ?? ''], margin: [0, 3, 0, 0] },
                            { text: [{ text: 'Turno: ', bold: true }, dto.turno?? ''], margin: [0, 3, 0, 0] },
                            (dto.orientacion !== '-' 
                                ? [{  
                                    text: [{ text: 'Modalidad: ', bold: true }, dto.orientacion ?? ''],
                                    margin: [0, 3, 0, 0]}]
                                : []
                            ),
                            { text: [{ text: 'Nivel: ', bold: true }, dto.nivel ?? ''], margin: [0, 3, 0, 0] },
                            { text: [{ text: 'Padre Responsable: ', bold: true }, `${nombrePadre} ${apellidoPadre}`], margin: [0, 3, 0, 0] },
                        ],
                    },
 
                    // Detalle
                    {
                        table: { widths: ['*'], body: [[{ text: 'DETALLE', alignment: 'center', bold: true, fontSize: 8 }]] },
                        layout: { fillColor: () => '#F2F2F2' },
                    },
                    {
                        margin: [0, 10, 0, 40],
                        text: `Recibimos de ${dto.clienteNombre.toUpperCase()} la suma de ${montoEnLetras} ($ ${montoFormateado}) en concepto de la ${dto.concepto.toLowerCase()}, correspondiente al plan de pagos de ${dto.nroCuotas} cuotas.`,
                    },
                    //Importe y eso
                    {
                        absolutePosition: { x: MARGIN_X, y: 660 },
                            table: {
                                widths: [COL_LABEL_WIDTH, COL_VALUE_WIDTH],
                                body: [
                                    [
                                        { text: 'Importe $', alignment: 'right', border: [false, true, false, false] },
                                        { text: montoFormateado, alignment: 'right', border: [false, true, false, false] },
                                    ],
                                    [
                                        { text: 'I.V.A. Inscr. %', alignment: 'right', border: [false, false, false, false] },
                                        { text: '', alignment: 'right', border: [false, false, false, false] },
                                    ],
                                ],
                            },
                                layout: {
                                    paddingTop: () => 3,
                                    paddingBottom: () => 6,
                                    paddingLeft: () => 4,
                                    paddingRight: () => 4,
                                },
                        },
                        //total
                        {
                            absolutePosition: { x: MARGIN_X, y: 700 }, // subí este número para bajarlo más
                            table: {
                                widths: [COL_LABEL_WIDTH, COL_VALUE_WIDTH],
                                body: [
                                    [
                                        { text: 'TOTAL $', alignment: 'right', bold: true, fontSize: 11, border: [false, true, false, false] },
                                        { text: montoFormateado, alignment: 'right', bold: true, fontSize: 11, border: [false, true, false, false] },
                                    ],
                                ],
                            },
                                layout: {
                                    paddingTop: () => 6,
                                    paddingBottom: () => 6,
                                    paddingLeft: () => 4,
                                    paddingRight: () => 4,
                                },
                        },

                    ...(dto.leyendaSenia === false? []:( [
                        {
                            absolutePosition: { x: MARGIN_X, y: 730 },
                            canvas: [{ type: 'line' as const, x1: 0, y1: 0, x2: CONTENT_WIDTH, y2: 0, lineWidth: 1, lineColor: '#000000' }],
                        },
                        {
                            absolutePosition: { x: MARGIN_X, y: 740 },
                            text: LEYENDA_SENIA,
                            fontSize: 6,
                            width: COL_LABEL_WIDTH + COL_VALUE_WIDTH,
                        },]as Content[])),
                        {
                            absolutePosition: { x: MARGIN_X, y: 770 },
                            text: 'COMPROBANTE NO VÁLIDO COMO FACTURA',
                            fontSize: 7,
                            italics: true,
                        },
                    ],
                };
 
            const pdfDoc = this.printer.createPdf(docDefinition);
            return await pdfDoc.getBuffer();
        }
        catch (error)
        {
            this.logger.error('Error al generar el PDF del recibo', error);
            throw error;
        }
    }

    async generarContratoVenta(dto: GenerarContratoDTO): Promise<Buffer>
    {
        try
        {
            const terminoSenia = dto.tieneSenia ? 'seña' : 'primera cuota';
            const terminoSeniaCorto = dto.tieneSenia ? 'seña' : 'cuota';
            const terminoSeniaConcepto = dto.tieneSenia ? 'Seña' : 'la primera cuota';

            // Encabezado: comprador(es) y colegio
            const compradoresTexto = dto.compradores.map(c => `${c.nombre} con DNI: ${c.dni}`).join(' ; ');
            let colegioTexto = dto.colegioNombre;
            if (dto.turno) colegioTexto += `, turno ${dto.turno}`;
            if (dto.orientacion) colegioTexto += `, modalidad ${dto.orientacion}`;

            // Cláusula PRIMERA: cantidades y entrega total (misma lista de productos)
            const listaProductosConUnidades = unirConY(dto.productos.map(p => `${p.cantidad} unidades de ${p.producto}`));
            const listaProductosSimple = unirConY(dto.productos.map(p => `${p.cantidad} ${p.producto}`));
            const hayBeneficios = !!dto.beneficios && dto.beneficios.length > 0;

            // Cláusula TERCERA: cuotas
            // En el plan de cuotas iguales lo que se guarda como seña es la 1era cuota: se suma al detalle
            // para que el contrato liste todas (ej. "3 cuotas iguales" = seña + 2 cuotas guardadas).
            const seniaComoCuota = !dto.tieneSenia;
            const cuotasContrato = seniaComoCuota
                ? [{ monto: dto.montoSenia ?? 0, vencimiento: undefined }, ...dto.cuotas]
                : dto.cuotas;

            const nroCuotas = cuotasContrato.length;
            const primerParrafoValores = dto.tieneSenia
                ? `En concepto de adelanto y fijación de precio de $ ${formatearMonto(dto.montoSenia)}.- por egresado más, ${nroCuotas} mensuales que serán abonadas de la siguiente forma:`
                : `${cantidadEnLetras(nroCuotas)} cuotas iguales de $ ${formatearMonto(cuotasContrato[0]?.monto)} que serán abonadas de la siguiente forma:`;

            const detalleCuotas: Content[] = cuotasContrato.map((cuota, i) =>
            {
                const ordinal = ordinalCuota(i + 1);
                const esUltima = i === cuotasContrato.length - 1;
                let texto: string;
                if (seniaComoCuota && i === 0) texto = `${ordinal} cuota de $ ${formatearMonto(cuota.monto)}, a abonar al momento de la contratación.`;
                else if (esUltima) texto = `${ordinal} cuota de $ ${formatearMonto(cuota.monto)}. La misma será contra entrega de las prendas/o 72hs antes de la entrega, según lo convenido.`;
                else texto = `${ordinal} cuota de $ ${formatearMonto(cuota.monto)} vencimiento el ${cuota.vencimiento ?? '____'}.`;
                return { text: texto, margin: [0, 2, 0, 0] };
            });

            const textoPrimeraInstancia = dto.tieneSenia
                ? 'Se realizará luego de 30 días de haber abonado la seña. Deben hacerlo en un único pago entre todos. En esta instancia, se debe tener aprobada la ficha técnica del modelo, la confirmación de envío a producción y la planilla de talles. A partir de este momento, no podrán realizar cambios en la cantidad pedida ni diseños de los productos.'
                : 'Deben hacerlo en un único pago entre todos. Una vez abonada, se elaborará una ficha técnica del modelo elegido (boceto digital) y podrán ver cómo quedará dicho modelo, con las inscripciones, tipografías, técnicas de bordados y estampados elegidos, tal como se indicó en el Inciso segundo.';
            const textoUltimaInstancia = dto.tieneSenia
                ? 'Esta cuota deberá abonarse exclusivamente una vez que el área de entregas se haya comunicado con el cliente para informar que el pedido se encuentra finalizado y listo para su entrega, y para coordinar fecha, modalidad de pago y entrega.'
                : 'Debe realizarse al momento de retirar el pedido o 72hs antes de la entrega de este, según lo convenido anteriormente. El mismo será retirado por un adulto autorizado previamente en la oficina de Crearte o lo recibirá en el domicilio pactado por ambas partes.';

            const instanciasProduccion: Content[] = cuotasContrato.map((_, i) =>
            {
                const ordinal = ordinalCuota(i + 1);
                let texto: string;
                if (i === 0) texto = textoPrimeraInstancia;
                else if (i === cuotasContrato.length - 1) texto = textoUltimaInstancia;
                else texto = `Se realizará luego de 30 días de haber abonado la ${ordinalCuota(i)} cuota. En esta instancia se realizará la firma de este acuerdo de partes.`;
                return { text: [{ text: `${ordinal} cuota: `, bold: true }, texto], margin: [0, 6, 0, 0], alignment: 'justify' as const };
            });

            // Bloques de firma: uno por cada comprador (el primero junto al de Crearte)
            const bloqueFirma = (etiqueta: string, aclaracion?: string, dniFijo?: string, imagenKey?: string): any => ({
                width: '48%',
                stack: [
                    imagenKey
                        ? { image: imagenKey, width: 90, alignment: 'center', margin: [0, 0, 0, -10] }
                        : { text: ' ', margin: [0, 30, 0, 0] },
                    { canvas: [{ type: 'line' as const, x1: 0, y1: 0, x2: 220, y2: 0, lineWidth: 1, lineColor: '#000000' }], margin: [0, 10, 0, 4] },
                    { text: etiqueta, alignment: 'center', fontSize: 9 },
                    { text: `Aclaración: ${aclaracion ?? ''}`, alignment: 'center', fontSize: 9 },
                    { text: `DNI: ${dniFijo ?? ''}`, alignment: 'center', fontSize: 9 },
                ],
            });

            // Las firmas de los compradores que ya firmaron se agregan como imágenes (firmaComprador0, 1, ...)
            const imagenesFirmas: Record<string, string> = {};
            const bloqueComprador = (indice: number) =>
            {
                const comprador = dto.compradores[indice];
                if (!comprador?.firma) return bloqueFirma('Firma representante colegio');

                const key = `firmaComprador${indice}`;
                imagenesFirmas[key] = `data:image/png;base64,${comprador.firma}`;
                return bloqueFirma('Firma representante colegio', comprador.nombre, comprador.dni, key);
            };

            const filaFirmaPrincipal: Content = {
                columns: [
                    bloqueComprador(0),
                    bloqueFirma('Firma representante Crearte Buzos', 'Adrian Coassini', '18.380.631', 'firmaAdrian'),
                ],
                columnGap: 20,
                margin: [0, 30, 0, 0],
            };

            const filasFirmasExtra: Content[] = [];
            for (let i = 1; i < dto.compradores.length; i += 2)
            {
                const columnas = [bloqueComprador(i)];
                if (dto.compradores[i + 1]) columnas.push(bloqueComprador(i + 1));
                filasFirmasExtra.push({
                    columns: columnas,
                    columnGap: 20,
                    margin: [0, 30, 0, 0],
                });
            }

            const docDefinition: TDocumentDefinitions = {
                pageSize: 'A4',
                pageMargins: [45, 40, 45, 40],
                defaultStyle: { font: 'Roboto', fontSize: 9 },
                images: {
                    logoCrearte: `data:image/png;base64,${this.logoBase64}`,
                    firmaAdrian: `data:image/png;base64,${this.firmaAdrianBase64}`,
                    ...imagenesFirmas,
                },
                content: [
                    { image: 'logoCrearte', width: 160, alignment: 'center', margin: [0, 0, 0, 10] },
                    { text: 'ACUERDO DE PARTES', bold: true, fontSize: 14, alignment: 'center', margin: [0, 0, 0, 20] },

                    {
                        text: [
                            'En la Ciudad de Lomas de Zamora a los ', { text: dto.diaFecha, bold: true }, ' días del mes de ', { text: dto.mesFecha, bold: true },
                            ' del año ', { text: dto.anioFecha, bold: true }, ', entre el Sr. ', { text: 'Coassini Adrián Alejandro', bold: true },
                            ' (titular de la empresa Crearte Buzos de Egresados) con ', { text: 'DNI 18.380.631', bold: true },
                            ', en adelante la empresa vendedora, y el/los Sres/ras: ', compradoresTexto,
                            ' ; (se adjuntan copias DNI frente y dorso), representantes del colegio ', colegioTexto,
                            ', situado en la localidad de ', dto.localidad, ' de la provincia de ', dto.provincia,
                            '; en adelante la parte compradora, convienen en celebrar el presente acuerdo, que se regirá por las siguientes cláusulas:',
                        ],
                        alignment: 'justify',
                    },

                    { text: 'PRIMERA:', bold: true, margin: [0, 14, 0, 4] },
                    {
                        text: [{ text: 'Cantidades: ', bold: true }, `La parte vendedora se compromete a entregar la cantidad de ${listaProductosConUnidades}, con las características del boceto adjunto.`],
                        alignment: 'justify',
                    },

                    ...(hayBeneficios ? ([
                        { text: 'Beneficios / Bonificaciones:', bold: true, margin: [0, 10, 0, 4] },
                        {
                            text: 'En atención a la cantidad de prendas adquiridas, conforme lo detallado en el apartado PRIMERA, la empresa vendedora otorgará los siguientes beneficios y/o bonificaciones:',
                            alignment: 'justify',
                        },
                        { ul: dto.beneficios as string[], margin: [0, 4, 0, 6] },
                        {
                            text: 'Dichos beneficios estarán sujetos al cumplimiento íntegro de las obligaciones asumidas por la parte compradora; en caso de incumplimiento de cualquiera de ellas, los mismos quedarán automáticamente sin efecto, sin que ello genere derecho a reclamo alguno.',
                            alignment: 'justify',
                        },
                        { text: 'Los beneficios se entregarán junto con la totalidad del pedido.', margin: [0, 4, 0, 0] },
                    ] as Content[]) : []),

                    {
                        text: `La entrega total del pedido será efectiva por un total de ${listaProductosSimple}.`,
                        bold: true,
                        margin: [0, 10, 0, 10],
                        alignment: 'justify',
                    },

                    { text: 'SEGUNDA:', bold: true, margin: [0, 10, 0, 4] },

                    ...(dto.tieneSenia ? ([
                        {
                            text: [{ text: 'Seña: ', bold: true }, `La misma será de un monto fijo de $ ${formatearMonto(dto.montoSenia)}.-`],
                            margin: [0, 0, 0, 4],
                        },
                    ] as Content[]) : []),

                    {
                        text: `Una vez abonada la ${terminoSenia}, se comenzará a trabajar con los sectores de Talles y Diseño de la empresa para completar la planilla de talles y firma del boceto digital.`,
                        alignment: 'justify',
                        margin: [0, 0, 0, 6],
                    },
                    {
                        text: `Se deja expresa constancia que, ante el ingreso de la ${terminoSeniaCorto}, la empresa ya comienza a generar costos y gastos, es por ello que, ante el arrepentimiento de compra transcurridos los 15 días, se le reconocerá y devolverá el 50% de lo abonado oportunamente en concepto de ${terminoSeniaConcepto}, y transcurridos los 30 días, no se hará efectiva ninguna devolución. - (Art.1059 c.c. "La entrega de seña o arras se interpreta como confirmatoria del acto, excepto que las partes convengan la facultad de arrepentirse; en tal caso, quien entregó la señal la pierde en beneficio de la otra, y quien la recibió, debe restituirla doblada…").-`,
                        alignment: 'justify',
                        margin: [0, 0, 0, 10],
                    },

                    {
                        text: [
                            { text: 'Talles y medidas: ', bold: true },
                            'El área de talles de la empresa vendedora enviará al comprador un instructivo digital, un video tutorial y una tabla de medidas que detallarán el procedimiento para determinar correctamente el talle correspondiente de cada prenda para cada egresado/a. Con base en esta información, el comprador deberá completar una planilla digital (“planilla de talles”) consignando el nombre o apodo (en caso de llevar) y el talle seleccionado para cada egresado/a.',
                        ],
                        alignment: 'justify',
                        margin: [0, 0, 0, 6],
                    },
                    { text: 'Una vez confirmada dicha planilla de talles por un adulto representante del curso no se podrán realizar más modificaciones en la misma. Sin excepciones.', bold: true, alignment: 'justify', margin: [0, 0, 0, 6] },
                    { text: 'La empresa vendedora, no se responsabiliza por error en la información enviada de los talles y/o cantidades de los productos por la parte compradora. La misma se responsabiliza de entregar los productos pedidos en la planilla de talles indicada.', bold: true, alignment: 'justify', margin: [0, 0, 0, 10] },

                    {
                        text: [
                            { text: 'Diseño: ', bold: true },
                            'desde el sector de diseño de la empresa vendedora, se elaborará una ficha técnica del modelo elegido (boceto digital) y el comprador podrá ver cómo quedará dicho modelo, con las inscripciones, tipografías, técnicas de bordados y estampados elegidos por el curso. Podrán hacer las modificaciones que se consideren necesarias. En caso de agregado de inscripciones o modificaciones en el diseño, luego de haber confirmado el presupuesto, el precio variará según corresponda.',
                        ],
                        alignment: 'justify',
                        margin: [0, 0, 0, 6],
                    },
                    { text: 'Una vez firmado dicho boceto por un adulto representante del curso no se podrán realizar más modificaciones en el mismo. Sin excepciones.', bold: true, alignment: 'justify', margin: [0, 0, 0, 6] },
                    { text: 'La empresa vendedora, no se responsabiliza por error en la información enviada y aprobada del boceto y/o diseño por la parte compradora. La misma se responsabiliza de entregar los productos tal como figuran en el boceto firmado.', bold: true, alignment: 'justify', margin: [0, 0, 0, 10] },
                    { text: '*Tener en cuenta que el atraso de la parte compradora en la entrega de la confirmación de envío a producción; planilla de talles o boceto de diseño perjudicará directamente en la fecha de entrega de las prendas.', italics: true, alignment: 'justify' },

                    { text: 'TERCERA:', bold: true, margin: [0, 14, 0, 4] },
                    {
                        text: [{ text: 'Valores / cotización: ', bold: true }, `El precio convenido por dicha operación es de $ ${formatearMonto(dto.montoTotal)} el cual será abonado de la siguiente manera:`],
                        alignment: 'justify',
                        margin: [0, 0, 0, 6],
                    },
                    { text: primerParrafoValores, margin: [0, 0, 0, 6] },
                    { stack: detalleCuotas, margin: [0, 0, 0, 10] },

                    { text: 'Instancias de producción y Refinanciación:', bold: true, margin: [0, 0, 0, 4] },
                    { stack: instanciasProduccion, margin: [0, 0, 0, 10] },

                    {
                        text: [{ text: 'Plazos: ', bold: true }, `La parte vendedora se compromete a entregar la cantidad solicitada en la cláusula primera, en el mes de ${dto.mesEntrega} de ${dto.anioEntrega}. Donde deberán quedar extinguidos todos los compromisos de pago, asumidos en el presente. - No se hará entrega de la mercadería, si ésta no ha sido saldada/abonada en su totalidad.-`],
                        alignment: 'justify',
                    },

                    { text: 'CUARTA:', bold: true, margin: [0, 14, 0, 4] },
                    {
                        text: [
                            { text: 'Entrega: ', bold: true },
                            'El pedido será entregado en su totalidad, no permitiéndose ni autorizándose entregas parciales bajo ninguna circunstancia.',
                        ],
                        alignment: 'justify',
                        margin: [0, 0, 0, 6],
                    },
                    { text: 'La fecha de entrega no podrá exceder los treinta (30) días corridos posteriores a la fecha de entrega pactada, plazo de gracia que se contempla únicamente en casos de demora en la provisión de materia prima o atraso en el cumplimiento de las obligaciones de pago por parte del cliente.', alignment: 'justify', margin: [0, 0, 0, 6] },
                    { text: 'Se deja expresamente establecido que el atraso en el pago de cualquiera de las cuotas, en cualquier instancia en que se encuentre la producción, alterará y perjudicará directamente los plazos de entrega del pedido.', alignment: 'justify', margin: [0, 0, 0, 6] },
                    { text: 'Una vez que el pedido se encuentre finalizado y listo para su entrega, el mismo podrá:', margin: [0, 0, 0, 4] },
                    { text: [{ text: 'a) Ser retirado ', bold: true }, 'en su totalidad por un adulto previamente autorizado y representante del curso, en las oficinas de Crearte, ubicadas en Lomas de Zamora; o'], alignment: 'justify', margin: [0, 0, 0, 6] },
                    {
                        text: [
                            { text: 'b) Ser enviado ', bold: true },
                            'a través de una empresa de envíos (Vía cargo o Andreani) a la dirección que el colegio cliente indique. En este caso, el despacho del pedido se realizará dentro de las setenta y dos (72) horas posteriores a la acreditación del pago total de la última cuota. El envío se efectuará en una única entrega, deberá ser recibido por un adulto responsable y el costo del mismo correrá exclusivamente por cuenta del cliente. La parte vendedora se encargará de la gestión integral del envío con la empresa de transporte correspondiente, y una vez despachado el pedido, proporcionará a la parte compradora el número de guía y/o código de seguimiento correspondiente.',
                        ],
                        alignment: 'justify',
                        margin: [0, 0, 0, 10],
                    },
                    { text: [{ text: 'Garantía: ', bold: true }, 'Todos los productos tienen un 1 (un) año de garantía ante cualquier falla relacionada a fábrica, producción o equivocación de la empresa vendedora, no así por mal uso de la prenda.'], alignment: 'justify', margin: [0, 0, 0, 10] },
                    { text: [{ text: 'Agregados: ', bold: true }, 'Una vez entregado el pedido, el colegio si desea, puede solicitar agregados de combos con un mínimo de 5 unidades. La empresa NO producirá prendas inferiores al mínimo estipulado en esta cláusula. El precio de cada combo será el de la lista vigente a esa fecha, es decir, la actual. La confirmación de dicho pedido de agregados y confección de los mismos quedará sujeta a la disponibilidad de producción de ese momento.'], alignment: 'justify' },

                    { text: 'QUINTA:', bold: true, margin: [0, 14, 0, 4] },
                    { text: 'Incumplimientos:', bold: true, margin: [0, 0, 0, 6] },
                    { text: [{ text: 'En la entrega de planillas de talles, firma de boceto digital o confirmación de envío a producción: ', decoration: 'underline' }, 'El mismo afectará directamente a la fecha de Entrega de los productos.-'], alignment: 'justify', margin: [0, 0, 0, 6] },
                    { text: [{ text: 'En el pago de las cuotas: ', decoration: 'underline' }, 'En caso de atraso, en algunas de las cuotas pactadas en la cláusula tercera, se cobrará un interés punitorio mensual del 5% dado que los artículos sufren aumentos inflacionarios permanentemente. - Ambas partes acuerdan darle a este contrato el carácter de Título ejecutivo, para hacer efectivo el cobro en caso de Mora y/o no pago de los productos, y su reclamo se ajustará expresamente al procedimiento ejecutivo que establece nuestro código de procedimiento Civil y comercial.-'], alignment: 'justify', margin: [0, 0, 0, 6] },
                    { text: [{ text: 'Arrepentimiento del padre y/o alumno: ', decoration: 'underline' }, 'Luego de hacer efectivo el pedido, mediante la seña y el envío de planillas, y al haberse abonado la cuota Nro 1, los costos/saldos pendientes del Padre/alumno deudor y/o arrepentido, serán absorbidos en su totalidad por el conjunto de padres restantes, prorrateándose lo debido en partes iguales.- Caso contrario, toda la entrega en general se verá supeditada al pago total de las mismas.-'], alignment: 'justify', margin: [0, 0, 0, 10] },
                    { text: 'En prueba de conformidad y aceptación se firman de manera virtual dos ejemplares de igual tenor y a un solo efecto en el lugar y fecha pactada.', alignment: 'justify' },

                    filaFirmaPrincipal,
                    ...filasFirmasExtra,
                ],
            };

            const pdfDoc = this.printer.createPdf(docDefinition);
            return await pdfDoc.getBuffer();
        }
        catch (error)
        {
            this.logger.error('Error al generar el PDF del contrato', error);
            throw error;
        }
    }

    async generarResumenTalles(dto: GenerarResumenTallesDTO): Promise<Buffer>
    {
        try
        {
            const SIN_BORDE: [boolean, boolean, boolean, boolean] = [false, false, false, false];
            const filasDatosColegio: any[][] = [
                [
                    { text: [{ text: 'Colegio: ', bold: true }, dto.colegioNombre], border: SIN_BORDE },
                    { text: [{ text: 'Localidad: ', bold: true }, [dto.localidad, dto.provincia].filter(Boolean).join(', ') || '-'], border: SIN_BORDE },
                ],
                [
                    { text: [{ text: 'Turno: ', bold: true }, dto.turno ?? '-'], border: SIN_BORDE },
                    { text: [{ text: 'Nivel: ', bold: true }, dto.nivel ?? '-'], border: SIN_BORDE },
                ],
            ];
            if (dto.orientacion)
            {
                filasDatosColegio.push([
                    { text: [{ text: 'Modalidad: ', bold: true }, dto.orientacion], border: SIN_BORDE },
                    { text: [{ text: 'Padre/madre responsable: ', bold: true }, dto.padreResponsable ?? '-'], border: SIN_BORDE },
                ]);
            }
            else
            {
                filasDatosColegio.push([
                    { text: [{ text: 'Padre/madre responsable: ', bold: true }, dto.padreResponsable ?? '-'], border: SIN_BORDE },
                    { text: '', border: SIN_BORDE },
                ]);
            }

            // Encabezado de cada hoja (logo, título y datos del colegio): va en el header del PDF,
            // así se repite en todas las páginas, incluso si la tabla de un producto ocupa más de una.
            // Se arma de nuevo en cada página porque pdfmake modifica los objetos que dibuja.
            const crearDatosColegio = (): Content => ({
                margin: [0, 12, 0, 0],
                table: {
                    widths: ['*', '*'],
                    body: filasDatosColegio,
                },
                layout: {
                    fillColor: () => COLOR_MARCA_SUAVE,
                    paddingLeft: () => 12,
                    paddingRight: () => 12,
                    paddingTop: () => 6,
                    paddingBottom: () => 6,
                    hLineWidth: () => 0,
                    vLineWidth: () => 0,
                },
            });

            const seccionTitulo = (texto: string): Content => ({
                margin: [0, 16, 0, 8],
                table: { widths: ['*'], body: [[{ text: texto.toUpperCase(), color: 'white', bold: true, fontSize: 13, margin: [10, 5, 0, 5] }]] },
                layout: { fillColor: () => COLOR_MARCA, hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 },
            });

            // Nombres del talle en la tipografía de bordado y, si algunas prendas quedaron sin nombre (filas sin
            // inscripción), un cartel rojo con cuántas son.
            const celdaInscripciones = (inscripciones: string[], cantidad: number): Content =>
            {
                const sinNombre = cantidad - inscripciones.length;
                const contenido: Content[] = [];
                if (inscripciones.length > 0)
                {
                    contenido.push({ text: inscripciones.join('   '), font: 'CollegeBlock', fontSize: 14 });
                }
                // Si ninguna prenda del talle tiene nombre no hace falta el cartel (se muestra '-')
                if (sinNombre > 0 && inscripciones.length > 0)
                {
                    contenido.push({
                        margin: [0, 6, 0, 0],
                        table: { body: [[{
                            text: `${sinNombre} ${sinNombre === 1 ? 'PRENDA' : 'PRENDAS'} SIN NOMBRE`,
                            font: 'CollegeBlock', fontSize: 14, color: 'white', fillColor: COLOR_SIN_NOMBRE, margin: [8, 2, 8, 2],
                        }]] },
                        layout: { hLineWidth: () => 0, vLineWidth: () => 0 },
                    });
                }
                return contenido.length > 0 ? { stack: contenido } : { text: '-', fontSize: 12 };
            };

            // Una hoja por producto: talle / cantidad / nombres, con las inscripciones
            // renderizadas en la tipografía oficial de bordado.
            const tablasPrendas: Content[] = dto.prendas.flatMap((producto, indice): Content[] => [
                {
                    ...(indice > 0 ? { pageBreak: 'before' as const } : {}),
                    margin: [0, 0, 0, 8],
                    table: {
                        widths: ['*', 'auto'],
                        body: [[
                            { text: producto.nombreProducto.toUpperCase(), color: 'white', bold: true, fontSize: 19, margin: [12, 9, 0, 9] },
                            { text: `Total: ${producto.total}`, color: 'white', bold: true, fontSize: 17, alignment: 'right', margin: [0, 10, 12, 9] },
                        ]],
                    },
                    layout: { fillColor: () => COLOR_MARCA, hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 },
                },
                {
                    table: {
                        headerRows: 1,
                        // Si la tabla sigue en otra hoja, un talle no se parte a la mitad (quedaría sin su etiqueta)
                        dontBreakRows: true,
                        widths: [65, 55, '*'],
                        body: [
                            [
                                { text: 'Talle', bold: true, fontSize: 11, color: 'white' },
                                { text: 'Cant.', bold: true, fontSize: 11, color: 'white' },
                                { text: 'Nombres o apodos', bold: true, fontSize: 11, color: 'white' },
                            ],
                            ...producto.talles.map((t): any[] => [
                                { text: t.talle, bold: true, fontSize: 20 },
                                { text: String(t.cantidad), fontSize: 20 },
                                celdaInscripciones(t.inscripciones, t.cantidad),
                            ]),
                        ],
                    },
                    layout: {
                        // Sin filas grises: el fondo de la fila tapaba el cartel rojo de prendas sin nombre (tabla anidada)
                        fillColor: (rowIndex: number) => (rowIndex === 0 ? COLOR_MARCA : null),
                        hLineWidth: () => 0.5,
                        vLineWidth: () => 0,
                        hLineColor: () => '#E2E2E2',
                        paddingLeft: () => 6,
                        paddingRight: () => 6,
                        paddingTop: () => 4,
                        paddingBottom: () => 4,
                    },
                    margin: [0, 0, 0, 10],
                },
            ]);

            // Combos y productos sueltos, tal como quedaron definidos en productos_pedidos.
            const filasCombos: any[] = dto.combos.map(combo => [
                { text: combo.nombreCombo, bold: true, fontSize: 12 },
                { text: combo.componentes.map(c => c.nombre).join(' + '), fontSize: 11, color: '#555555' },
                { text: String(combo.cantidad), fontSize: 12, alignment: 'center' },
            ]);
            const filasSueltas: any[] = dto.sueltas.map(suelto => [
                { text: suelto.nombre, bold: true, fontSize: 12 },
                { text: 'Producto individual', fontSize: 11, color: '#555555' },
                { text: String(suelto.cantidad), fontSize: 12, alignment: 'center' },
            ]);

            const tablaCombosYSueltas: Content[] = (filasCombos.length + filasSueltas.length) > 0 ? [{
                table: {
                    headerRows: 1,
                    widths: ['*', '*', 60],
                    body: [
                        [
                            { text: 'Producto', bold: true, fontSize: 11, color: 'white' },
                            { text: 'Detalle', bold: true, fontSize: 11, color: 'white' },
                            { text: 'Cant.', bold: true, fontSize: 11, color: 'white', alignment: 'center' },
                        ],
                        ...filasCombos,
                        ...filasSueltas,
                    ],
                },
                layout: {
                    fillColor: (rowIndex: number) => (rowIndex === 0 ? COLOR_MARCA : (rowIndex % 2 === 0 ? COLOR_GRIS_SUAVE : null)),
                    hLineWidth: () => 0.5,
                    vLineWidth: () => 0,
                    hLineColor: () => '#E2E2E2',
                    paddingLeft: () => 6,
                    paddingRight: () => 6,
                    paddingTop: () => 4,
                    paddingBottom: () => 4,
                },
            }] : [{ text: 'No hay productos cargados en el pedido.', italics: true, fontSize: 12, color: '#777777' }];

            const beneficiosContent: Content[] = dto.beneficios.length > 0
                ? [{ ul: dto.beneficios, fontSize: 12, margin: [0, 0, 0, 0] }]
                : [{ text: 'No hay beneficios ni bonificaciones aplicados a este pedido.', italics: true, fontSize: 12, color: '#777777' }];

            // Si el cliente ya firmó, la firma va al final del documento y los textos
            // dejan de decir que es un resumen previo a la confirmación.
            const firmado = !!dto.firmaBase64;
            const imagenes: Record<string, string> = { logoCrearte: `data:image/png;base64,${this.logoBase64}` };
            const firmaContent: Content[] = [];

            if (firmado)
            {
                imagenes['firmaCliente'] = `data:image/png;base64,${dto.firmaBase64}`;
                const fecha = dto.fechaFirma ? new Date(dto.fechaFirma).toLocaleDateString('es-AR') : null;

                firmaContent.push(
                    seccionTitulo('Confirmación de talles'),
                    {
                        unbreakable: true,
                        stack: [
                            { text: 'Con esta firma se confirma la planilla de talles detallada en este documento. Una vez confirmada no se podrán realizar más modificaciones.', fontSize: 12, alignment: 'justify', margin: [0, 0, 0, 10] },
                            {
                                table: {
                                    widths: ['*'],
                                    body: [[{
                                        text: dto.muestrasFisicas ? LEYENDA_FIRMA_TALLES_MUESTRAS : LEYENDA_FIRMA_TALLES_TUTORIAL,
                                        fontSize: 11, bold: true, color: COLOR_LEYENDA_FIRMA_TALLES, alignment: 'justify',
                                    }]],
                                },
                                layout: {
                                    fillColor: () => '#FDECEC',
                                    hLineWidth: () => 1, vLineWidth: () => 1,
                                    hLineColor: () => COLOR_LEYENDA_FIRMA_TALLES, vLineColor: () => COLOR_LEYENDA_FIRMA_TALLES,
                                    paddingLeft: () => 8, paddingRight: () => 8, paddingTop: () => 6, paddingBottom: () => 6,
                                },
                                margin: [0, 0, 0, 14],
                            },
                            {
                                columns: [
                                    {
                                        width: 200,
                                        stack: [
                                            { image: 'firmaCliente', width: 180, alignment: 'center' },
                                            { canvas: [{ type: 'line' as const, x1: 0, y1: 2, x2: 200, y2: 2, lineWidth: 0.8, lineColor: '#555555' }] },
                                            { text: 'Firma', bold: true, fontSize: 11, alignment: 'center', margin: [0, 4, 0, 0] },
                                            ...(dto.padreResponsable ? [{ text: `Aclaración: ${dto.padreResponsable}`, fontSize: 11, alignment: 'center' as const }] : []),
                                            ...(fecha ? [{ text: `Fecha: ${fecha}`, fontSize: 11, alignment: 'center' as const }] : []),
                                        ],
                                    },
                                    { width: '*', text: '' },
                                ],
                            },
                        ],
                    },
                );
            }

            const docDefinition: TDocumentDefinitions = {
                pageSize: 'A4',
                // El margen de arriba deja lugar para el encabezado (header) que se repite en cada hoja
                pageMargins: [40, MARGEN_SUPERIOR_RESUMEN_TALLES, 40, 50],
                defaultStyle: { font: 'Roboto', fontSize: 12 },
                images: imagenes,
                footer: (currentPage: number, pageCount: number) => ({
                    margin: [40, 0, 40, 20],
                    columns: [
                        { text: firmado ? 'Planilla de talles confirmada y firmada.' : 'Resumen previo a la confirmación de talles — no reemplaza la planilla firmada.', fontSize: 7, italics: true, color: '#999999' },
                        { text: `${currentPage} / ${pageCount}`, fontSize: 7, alignment: 'right', color: '#999999' },
                    ],
                }),
                header: (): Content => ({
                    margin: [40, 30, 40, 0],
                    stack: [
                        {
                            columns: [
                                { image: 'logoCrearte', width: 110 },
                                {
                                    width: '*',
                                    stack: [
                                        { text: 'RESUMEN DE TALLES', bold: true, fontSize: 18, color: COLOR_MARCA, alignment: 'right' },
                                        { text: firmado ? 'Planilla de talles confirmada' : 'Documento de verificación previo a la confirmación', fontSize: 11, alignment: 'right', color: '#777777' },
                                    ],
                                    margin: [0, 6, 0, 0],
                                },
                            ],
                        },
                        { canvas: [{ type: 'line' as const, x1: 0, y1: 8, x2: 515, y2: 8, lineWidth: 1.5, lineColor: COLOR_MARCA }] },
                        crearDatosColegio(),
                    ],
                }),
                content: [
                    ...(tablasPrendas.length > 0
                        ? tablasPrendas
                        : [{ text: 'Todavía no hay talles cargados.', italics: true, fontSize: 12, color: '#777777' } as Content]),

                    // Última hoja: resumen del pedido y, si ya se confirmó, la firma
                    { ...(seccionTitulo('Combos y productos sueltos') as object), pageBreak: 'before', margin: [0, 0, 0, 8] } as Content,
                    ...tablaCombosYSueltas,

                    seccionTitulo('Beneficios del pedido'),
                    ...beneficiosContent,

                    ...firmaContent,
                ],
            };

            const pdfDoc = this.printer.createPdf(docDefinition);
            return await pdfDoc.getBuffer();
        }
        catch (error)
        {
            this.logger.error('Error al generar el PDF del resumen de talles', error);
            throw error;
        }
    }
}

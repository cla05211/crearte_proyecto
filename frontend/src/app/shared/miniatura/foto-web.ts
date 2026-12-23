// Prepara una foto para la página web pública: la achica y la pasa a WebP en el navegador,
// en dos tamaños (grande y chica). Igual que generar-miniatura.ts: usa la memoria de la compu de quien la sube,
// no la del servidor (en Vercel el back no puede recibir archivos de más de 4.5 MB).
const CALIDAD_WEBP = 0.82;

export interface TamaniosFotoWeb
{
    grande: number;   // ancho en px (si la foto es más angosta, no se agranda)
    chica: number;
}

// Diseños (fotos verticales 2:3): la chica es la del carrusel, la grande la del modal
export const TAMANIOS_DISENIO: TamaniosFotoWeb = { grande: 1600, chica: 800 };
// Secciones (fondos de Inicio, Pedí presupuesto): ocupan toda la pantalla
export const TAMANIOS_SECCION: TamaniosFotoWeb = { grande: 1920, chica: 960 };

export async function prepararFotoWeb(imagen: Blob, tamanios: TamaniosFotoWeb): Promise<{ grande: Blob; chica: Blob }>
{
    // Si el navegador no puede leer la imagen (ej: HEIC del celular), esto falla y se avisa
    const bitmap = await createImageBitmap(imagen);

    try
    {
        return {
            grande: await achicarAWebp(bitmap, tamanios.grande),
            chica: await achicarAWebp(bitmap, tamanios.chica),
        };
    }
    finally
    {
        bitmap.close();
    }
}

async function achicarAWebp(bitmap: ImageBitmap, anchoMaximo: number): Promise<Blob>
{
    const escala = Math.min(1, anchoMaximo / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);

    const contexto = canvas.getContext('2d')!;
    contexto.imageSmoothingQuality = 'high';
    contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(b => b ? resolve(b) : reject(new Error('No se pudo preparar la foto')), 'image/webp', CALIDAD_WEBP));

    canvas.width = canvas.height = 0;

    // Algunos navegadores viejos (Safari) no saben generar WebP y devuelven PNG
    if (blob.type !== 'image/webp')
    {
        throw new Error('Este navegador no puede preparar las fotos. Probá desde Chrome, Edge o Firefox.');
    }

    return blob;
}

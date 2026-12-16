// Achica una foto en el navegador para usarla de miniatura (~30-60 KB).
// Igual que las previews de bocetos: usa la memoria de la compu de quien la genera, no la del servidor.
const LADO_MAXIMO = 480;
const CALIDAD_JPG = 0.8;

export async function generarMiniatura(imagen: Blob): Promise<Blob>
{
    // Si el navegador no puede leer la imagen, esto falla y en la lista queda el ícono
    const bitmap = await createImageBitmap(imagen);

    try
    {
        const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * escala);
        canvas.height = Math.round(bitmap.height * escala);

        const contexto = canvas.getContext('2d')!;
        // Fondo blanco: los PNG transparentes pasados a JPG quedarían negros
        contexto.fillStyle = '#ffffff';
        contexto.fillRect(0, 0, canvas.width, canvas.height);
        contexto.imageSmoothingQuality = 'high';
        contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob(b => b ? resolve(b) : reject(new Error('No se pudo generar la miniatura')), 'image/jpeg', CALIDAD_JPG));

        canvas.width = canvas.height = 0;
        return blob;
    }
    finally
    {
        bitmap.close();
    }
}

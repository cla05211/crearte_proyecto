// Arma un collage con 3 a 5 fotos para el fondo de Experiencia Crearte (página web).
// Lo dibuja el navegador en un canvas, en dos versiones:
//   - horizontal (compu): la primera foto grande a la izquierda y el resto a la derecha
//   - vertical (celular): la primera foto grande arriba y el resto abajo
// Si se cambian las plantillas, cambiarlas también en el script de carga inicial (si se vuelve a usar).

export const MINIMO_FOTOS_COLLAGE = 3;
export const MAXIMO_FOTOS_COLLAGE = 5;

const COLOR_SEPARACION = '#6e1243';   // bordó de la marca
const SEPARACION = 8;                 // px entre fotos
const CALIDAD_WEBP = 0.82;

export const TAMANIO_COLLAGE_HORIZONTAL = { ancho: 1920, alto: 1080 };
export const TAMANIO_COLLAGE_VERTICAL = { ancho: 1080, alto: 1920 };

// Recuadro de cada foto en fracciones del collage: x, y, ancho, alto (0 a 1)
type Recuadro = [number, number, number, number];

const PLANTILLAS_HORIZONTALES: Record<number, Recuadro[]> = {
  3: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  4: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.25, 0.5], [0.75, 0.5, 0.25, 0.5]],
  5: [[0, 0, 0.4, 1], [0.4, 0, 0.3, 0.5], [0.7, 0, 0.3, 0.5], [0.4, 0.5, 0.3, 0.5], [0.7, 0.5, 0.3, 0.5]],
};

const PLANTILLAS_VERTICALES: Record<number, Recuadro[]> = {
  3: [[0, 0, 1, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  4: [[0, 0, 1, 0.5], [0, 0.5, 0.5, 0.25], [0.5, 0.5, 0.5, 0.25], [0, 0.75, 1, 0.25]],
  5: [[0, 0, 1, 0.5], [0, 0.5, 0.5, 0.25], [0.5, 0.5, 0.5, 0.25], [0, 0.75, 0.5, 0.25], [0.5, 0.75, 0.5, 0.25]],
};

export async function armarCollageWeb(fotos: Blob[]): Promise<{ grande: Blob; chica: Blob }>
{
  if (fotos.length < MINIMO_FOTOS_COLLAGE || fotos.length > MAXIMO_FOTOS_COLLAGE)
  {
    throw new Error(`El collage lleva de ${MINIMO_FOTOS_COLLAGE} a ${MAXIMO_FOTOS_COLLAGE} fotos.`);
  }

  // Si el navegador no puede leer alguna (ej: HEIC del celular), esto falla y se avisa
  const bitmaps = await Promise.all(fotos.map(foto => createImageBitmap(foto)));

  try
  {
    return {
      grande: await dibujarCollage(bitmaps, TAMANIO_COLLAGE_HORIZONTAL, PLANTILLAS_HORIZONTALES[fotos.length]),
      chica: await dibujarCollage(bitmaps, TAMANIO_COLLAGE_VERTICAL, PLANTILLAS_VERTICALES[fotos.length]),
    };
  }
  finally
  {
    bitmaps.forEach(b => b.close());
  }
}

async function dibujarCollage(fotos: ImageBitmap[], tamanio: { ancho: number; alto: number }, plantilla: Recuadro[]): Promise<Blob>
{
  const canvas = document.createElement('canvas');
  canvas.width = tamanio.ancho;
  canvas.height = tamanio.alto;

  const contexto = canvas.getContext('2d')!;
  contexto.imageSmoothingQuality = 'high';
  contexto.fillStyle = COLOR_SEPARACION;
  contexto.fillRect(0, 0, canvas.width, canvas.height);

  plantilla.forEach(([x, y, ancho, alto], indice) =>
  {
    dibujarCubriendo(contexto, fotos[indice],
      Math.round(x * canvas.width + SEPARACION / 2),
      Math.round(y * canvas.height + SEPARACION / 2),
      Math.round(ancho * canvas.width - SEPARACION),
      Math.round(alto * canvas.height - SEPARACION));
  });

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('No se pudo armar el collage')), 'image/webp', CALIDAD_WEBP));

  canvas.width = canvas.height = 0;

  if (blob.type !== 'image/webp')
  {
    throw new Error('Este navegador no puede armar el collage. Probá desde Chrome, Edge o Firefox.');
  }

  return blob;
}

// Igual que object-fit: cover. Escala la foto lo justo para tapar el recuadro y recorta lo que sobra:
// centrado a lo ancho y un poco más de abajo que de arriba (las caras suelen estar arriba).
function dibujarCubriendo(contexto: CanvasRenderingContext2D, foto: ImageBitmap, x: number, y: number, ancho: number, alto: number)
{
  const escala = Math.max(ancho / foto.width, alto / foto.height);
  const anchoOrigen = ancho / escala;
  const altoOrigen = alto / escala;
  const xOrigen = (foto.width - anchoOrigen) / 2;
  const yOrigen = (foto.height - altoOrigen) * 0.4;

  contexto.drawImage(foto, xOrigen, yOrigen, anchoOrigen, altoOrigen, x, y, ancho, alto);
}

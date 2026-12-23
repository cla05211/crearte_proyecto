// Carga inicial del contenido de la página web (diseños del catálogo y fotos de Inicio y Pedí presupuesto)
// en las tablas web_disenios / web_imagenes y el bucket "web". Se corre UNA vez, a mano, desde la carpeta backend:
//
//   node scripts/cargar-contenido-web.mjs "<carpeta con las fotos>"
//
// La carpeta tiene que tener esta forma (las fotos ya en WebP, grande y chica):
//   disenios/01 Aura/1.webp, 1.chica.webp, 2.webp, 2.chica.webp ...   -> el número de adelante es el orden en el carrusel
//   home/1.webp, 1.chica.webp ...                                     -> el nombre de la carpeta (sin el número) es el del diseño
//   presupuesto/1.webp, 1.chica.webp
//   experiencia/1.webp (collage horizontal), 1.chica.webp (collage vertical) ...
//   sobre/1.webp, 1.chica.webp ...                                    -> 1 portada, 2 telas, 3 diseño, 4 talles, 5 administración
//
// Se cargan solo las carpetas que existan. Para sumar una sección a lo que ya está cargado, usar una carpeta
// que tenga solo esa sección y agregar --forzar.
//
// Usa SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY del .env del back (o del archivo que se indique con --env=...). Si ya hay contenido cargado no hace nada,
// salvo que se agregue --forzar (en ese caso suma lo de la carpeta a lo que ya hay).

import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const BUCKET = 'web';
const SECCIONES = ['home', 'presupuesto', 'experiencia', 'sobre'];

const argumentos = process.argv.slice(2);
const forzar = argumentos.includes('--forzar');
const carpetaBase = argumentos.find(a => !a.startsWith('--'));

if (!carpetaBase || !existsSync(carpetaBase))
{
    console.error('Indicá la carpeta con las fotos: node scripts/cargar-contenido-web.mjs "<carpeta>"');
    process.exit(1);
}

// Por defecto usa el .env (base de pruebas). Para otra base: --env=.env.production.local
const archivoEnv = argumentos.find(a => a.startsWith('--env='))?.slice('--env='.length) ?? '.env';

try
{
    process.loadEnvFile(archivoEnv);
}
catch
{
    console.error(`No se encontró ${archivoEnv}. Corré el script parado en la carpeta backend.`);
    process.exit(1);
}

console.log(`Base: ${new URL(process.env.SUPABASE_URL).host} (variables de ${archivoEnv})`);

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
});

// "01 Aura Mundial" -> { orden: 1, nombre: "Aura Mundial" }
function leerNombreCarpeta(nombreCarpeta)
{
    const coincidencia = nombreCarpeta.match(/^(\d+)\s*[-_.]?\s*(.+)$/);
    return coincidencia
        ? { orden: Number(coincidencia[1]), nombre: coincidencia[2].trim() }
        : { orden: Number.MAX_SAFE_INTEGER, nombre: nombreCarpeta.trim() };
}

// Fotos numeradas de una carpeta, en orden: [{ grande: ".../1.webp", chica: ".../1.chica.webp" }, ...]
function leerFotos(carpeta)
{
    return readdirSync(carpeta)
        .filter(archivo => /^\d+\.webp$/i.test(archivo))
        .sort((a, b) => parseInt(a) - parseInt(b))
        .map(archivo =>
        {
            const chica = join(carpeta, archivo.replace(/\.webp$/i, '.chica.webp'));

            if (!existsSync(chica))
            {
                throw new Error(`Falta la versión chica de ${join(carpeta, archivo)}`);
            }

            return { grande: join(carpeta, archivo), chica };
        });
}

async function subir(ruta, archivoLocal)
{
    const { error } = await supabase.storage
        .from(BUCKET)
        .upload(ruta, readFileSync(archivoLocal), { contentType: 'image/webp' });

    if (error)
    {
        throw new Error(`No se pudo subir ${archivoLocal}: ${error.message}`);
    }
}

// Sube la grande y la chica con la misma ruta que usa el sistema: {carpeta}/{uuid}.webp y {carpeta}/{uuid}.chica.webp
async function subirFoto(carpetaBucket, foto)
{
    const ruta = `${carpetaBucket}/${randomUUID()}.webp`;
    await subir(ruta, foto.grande);
    await subir(ruta.replace(/\.webp$/, '.chica.webp'), foto.chica);
    return ruta;
}

async function insertarImagenes(rutas, tipo, idDisenio)
{
    const { error } = await supabase
        .from('web_imagenes')
        .insert(rutas.map((ruta, indice) => ({ tipo, id_disenio: idDisenio, archivo_url: ruta, orden: indice + 1 })));

    if (error)
    {
        throw new Error(error.message);
    }
}

async function hayContenido()
{
    const [disenios, imagenes] = await Promise.all([
        supabase.from('web_disenios').select('id', { count: 'exact', head: true }),
        supabase.from('web_imagenes').select('id', { count: 'exact', head: true }),
    ]);

    if (disenios.error || imagenes.error)
    {
        throw new Error((disenios.error ?? imagenes.error).message + ' (¿corriste la migración?)');
    }

    return (disenios.count ?? 0) + (imagenes.count ?? 0) > 0;
}

async function cargarDisenios()
{
    const carpeta = join(carpetaBase, 'disenios');
    if (!existsSync(carpeta)) return;

    const disenios = readdirSync(carpeta)
        .filter(nombre => statSync(join(carpeta, nombre)).isDirectory())
        .map(nombre => ({ ...leerNombreCarpeta(nombre), fotos: leerFotos(join(carpeta, nombre)) }))
        .sort((a, b) => a.orden - b.orden);

    for (const [indice, disenio] of disenios.entries())
    {
        if (!disenio.fotos.length)
        {
            console.warn(`- ${disenio.nombre}: no tiene fotos, se saltea`);
            continue;
        }

        const rutas = [];
        for (const foto of disenio.fotos)
        {
            rutas.push(await subirFoto('disenios', foto));
        }

        const { data, error } = await supabase
            .from('web_disenios')
            .insert({ nombre: disenio.nombre, orden: indice + 1 })
            .select('id')
            .single();

        if (error)
        {
            throw new Error(error.message);
        }

        await insertarImagenes(rutas, 'disenio', data.id);
        console.log(`- ${disenio.nombre}: ${rutas.length} fotos`);
    }
}

async function cargarSecciones()
{
    for (const tipo of SECCIONES)
    {
        const carpeta = join(carpetaBase, tipo);
        if (!existsSync(carpeta)) continue;

        const rutas = [];
        for (const foto of leerFotos(carpeta))
        {
            rutas.push(await subirFoto(tipo, foto));
        }

        await insertarImagenes(rutas, tipo, null);
        console.log(`- Sección ${tipo}: ${rutas.length} fotos`);
    }
}

if (!forzar && await hayContenido())
{
    console.log('Ya hay contenido de la web cargado. Si igual querés sumar lo de la carpeta, agregá --forzar.');
    process.exit(0);
}

console.log('Cargando diseños...');
await cargarDisenios();
console.log('Cargando secciones...');
await cargarSecciones();
console.log('Listo. Revisalo en Página web del sistema y publicá los cambios.');

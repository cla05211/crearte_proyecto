// Opciones de colegio que se usan en más de una pantalla (son las mismas de nueva venta).
export const PROVINCIAS = ["Buenos Aires","Catamarca","Chaco","Chubut","Córdoba","Corrientes","Entre Ríos",
    "Formosa","Jujuy","La Pampa","La Rioja","Mendoza","Misiones","Neuquén","Río Negro","Salta",
    "San Juan","San Luis","Santa Cruz","Santa Fe","Santiago del Estero","Tierra del Fuego","Tucumán",
    "Ciudad Autónoma de Buenos Aires"];

export const ORIENTACIONES = ["Sociales", "Naturales", "Arte", "Economía", "Técnica", "Teatro", "Educación física",
    "Administración de empresas", "Turismo", "Electromecánica", "Maestro mayor de obras", "Comunicación",
    "Industrial", "Informática", "Contabilidad", "Humanidades", "Mecánica", "Química", "Lenguas extranjeras",
    "Idiomas", "Audiovisual", "Agro", "Programación", "Música", "Literatura", "Educación social", "Artística",
    "Humanístico", "Pedagogía", "Bachiller", "-"];

// value = lo que se guarda en la base (sin tildes, en minúscula); label = lo que se muestra
export const NIVELES = [
    { value: 'secundaria', label: 'Secundaria' },
    { value: 'primaria', label: 'Primaria' },
    { value: 'jardin', label: 'Jardín' },
] as const;

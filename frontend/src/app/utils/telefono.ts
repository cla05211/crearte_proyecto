// Teléfono argentino para WhatsApp: código de área + número, 10 dígitos, sin 0 adelante ni 15.
// Ej. válidos: 11 2345-6789 · 221 412-3456 · 2944 12-3456
// Ej. inválidos: 011 15 2345-6789 (0 y 15) · 15 2345-6789 (falta el código de área)
export const soloDigitos = (telefono: string | null | undefined): string => (telefono ?? '').replace(/\D/g, '');

// Link para abrir el chat con un cliente. Los celulares argentinos en WhatsApp llevan 549 adelante.
export const linkWhatsappCliente = (numero: string): string =>
{
    let digitos = soloDigitos(numero);
    if (digitos.startsWith('54') && !digitos.startsWith('549'))
    {
        digitos = '549' + digitos.slice(2);
    }
    return `https://wa.me/${digitos}`;
};

export const telefonoValido = (telefono: string | null | undefined): boolean =>
{
    const digitos = soloDigitos(telefono);
    return digitos.length === 10 && !digitos.startsWith('0') && !digitos.startsWith('15');
};

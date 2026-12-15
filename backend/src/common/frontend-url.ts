/**
 * Devuelve la URL base del front para armar links (mails, activación, etc.).
 *
 * FRONTEND_URL puede traer varias URLs separadas por coma (main.ts las usa para CORS).
 * Para los links se usa solo la primera, sin comillas, espacios ni barra final.
 */
export function urlBaseFrontend(valor: string | undefined): string
{
  const primera = (valor ?? '')
    .split(',')
    .map(o => o.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, ''))
    .find(o => !!o);

  if (!primera)
  {
    throw new Error('FRONTEND_URL no está configurada');
  }

  return primera;
}

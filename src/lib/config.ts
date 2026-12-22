import { Platform } from 'react-native';

// Dominio público de la web. El QR de cada sala apunta a SITE_URL/sala/CODIGO.
const DEFAULT_SITE_URL = 'https://dnd-combate.vercel.app';

/**
 * En web se usa el origen actual, así el QR sirve también en local o en un preview de Vercel.
 * En la app nativa se usa el dominio público (o EXPO_PUBLIC_SITE_URL si está definido).
 */
export function siteUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return (process.env.EXPO_PUBLIC_SITE_URL ?? DEFAULT_SITE_URL).replace(/\/+$/, '');
}

export function roomUrl(code: string): string {
  return `${siteUrl()}/sala/${code}`;
}

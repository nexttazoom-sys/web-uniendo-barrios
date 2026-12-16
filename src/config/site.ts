/**
 * Configuración centralizada de Agrupación Cultural Uniendo Barrios – Paipote.
 * Edita este único archivo para actualizar WhatsApp, correo, dominio o redes sociales.
 */

const base = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");

export function assetPath(relativePath: string): string {
  const clean = relativePath.startsWith("/") ? relativePath : `/${relativePath}`;
  return `${base}${clean}`;
}

export const WHATSAPP_PUBLICIDAD = "56951409184";

export const SITE_CONFIG = {
  name: "Agrupación Cultural Uniendo Barrios – Paipote",
  shortName: "Uniendo Barrios",
  domain: "uniendobarrios.cl",
  url: "https://uniendobarrios.cl",
  location: "Paipote, Atacama, Chile",
  email: "contacto@uniendobarrios.cl",
  whatsapp: import.meta.env["VITE_WHATSAPP_NUMBER"] || WHATSAPP_PUBLICIDAD,
  whatsappPublicidad: WHATSAPP_PUBLICIDAD,
  whatsappDisplay: "+56 9 5140 9184",
  logo: assetPath("/images/logo-uniendo-barrios.jpg"),
  defaultAfiche: assetPath("/images/afiche-paipote.jpg"),
  defaultBanner: assetPath("/images/og-banner.jpg"),
  favicon: assetPath("/favicon.png"),
  socials: {
    instagram: "https://www.instagram.com/uniendobarriospaipote/",
    facebook: "https://www.facebook.com/uniendobarriospaipote/",
    youtube: "https://www.youtube.com/@uniendobarriospaipote",
  },
} as const;

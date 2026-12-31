import { z } from "zod";
import { SITE_CONFIG } from "@/config/site";

export const tables = ["banners", "news", "entrepreneurs", "collaborators"] as const;
export type ContentTable = (typeof tables)[number];

export type ContentRecord = {
  id: string;
  title: string;
  body?: string;
  label?: string;
  link?: string;
  emoji?: string;
  image: string;
  gallery?: string[];
  slug?: string;
  category?: string;
  event_date?: string;
  event_time?: string;
  location?: string;
  sponsors?: string;
  youtube_url?: string;
  active?: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
  sort_order: number;
  status: string;
  publish_at: string;
  created_at: string;
};

export type ContactSubmission = {
  id: string;
  name: string;
  email: string;
  reason: string;
  message: string;
  created_at: string;
};

export type PublicContent = Record<ContentTable, ContentRecord[]>;

export const nav = [
  ["Inicio", "/"],
  ["Historia", "/historia"],
  ["Noticias", "/noticias"],
  ["Emprendedores", "/emprendedores"],
  ["Económicos", "/economicos"],
  ["Contacto", "/contacto"],
  ["Login", "/login"],
] as const;

export const site = SITE_CONFIG;

export function whatsappUrl(message: string, number: string = site.whatsapp) {
  return /^569\d{8}$/.test(number)
    ? `https://wa.me/${number}?text=${encodeURIComponent(message)}`
    : null;
}

export function youtubeId(url: string) {
  try {
    const trimmed = url.trim();
    if (!trimmed) return null;
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    if (host === "youtu.be" || host === "www.youtu.be") {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return id && /^[\w-]{11}$/.test(id) ? id : null;
    }
    if (
      [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "www.youtube-nocookie.com",
        "youtube-nocookie.com",
      ].includes(host)
    ) {
      const fromQuery = u.searchParams.get("v");
      if (fromQuery && /^[\w-]{11}$/.test(fromQuery)) return fromQuery;

      const segments = u.pathname.split("/").filter(Boolean);
      const prefix = segments[0]?.toLowerCase();
      if (prefix && ["embed", "shorts", "live", "v"].includes(prefix)) {
        const candidate = segments[1];
        return candidate && /^[\w-]{11}$/.test(candidate) ? candidate : null;
      }
      return null;
    }
    return null;
  } catch {
    return null;
  }
}

export function youtubeWatchUrl(url: string): string | null {
  const id = youtubeId(url);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Ingresa tu nombre (al menos 2 caracteres).")
    .max(100, "El nombre es demasiado largo."),
  email: z.email("Ingresa un correo electrónico válido.").max(255),
  reason: z.string().trim().min(2, "Selecciona un motivo de contacto.").max(100),
  message: z
    .string()
    .trim()
    .min(10, "Cuéntanos un poco más (al menos 10 caracteres).")
    .max(5000, "El mensaje es demasiado largo."),
  trap: z.string().max(100).default(""),
});

export function bannerIsActive(
  b: {
    status: string;
    active?: boolean;
    publish_at: string;
    starts_at?: string | null;
    ends_at?: string | null;
  },
  now: string,
) {
  const time = Date.parse(now);
  return (
    b.status === "published" &&
    b.active !== false &&
    Date.parse(b.publish_at) <= time &&
    (!b.starts_at || Date.parse(b.starts_at) <= time) &&
    (!b.ends_at || Date.parse(b.ends_at) >= time)
  );
}

export function dateLabel(value: string) {
  return new Intl.DateTimeFormat("es-CL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value.length === 10 ? `${value}T12:00:00Z` : value));
}

export function dateTimeLabel(value: string) {
  return new Intl.DateTimeFormat("es-CL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export const historyText =
  "La Agrupación UNIENDO BARRIOS se creó el año 2016, luego del gran aluvión del 2015, con la finalidad de promover la cultura entregando alegría en un lugar que había quedado desolado tras el desastre. Así se creó un espacio de alegría y entretención que antes no contaba con un evento como este. La iniciativa se hizo junto a Kalambrester United Fútbol Club, y luego se integraron más agrupaciones.";

export function pageHead(title: string, description: string, image?: string) {
  const ogImage = image || site.defaultBanner;
  const fullImage = ogImage.startsWith("http")
    ? ogImage
    : ogImage.startsWith("data:")
      ? `${site.url}${site.defaultBanner}`
      : `${site.url}${ogImage.startsWith("/") ? ogImage : `/${ogImage}`}`;
  return {
    meta: [
      { title: `${title} | Uniendo Barrios – Paipote` },
      { name: "description", content: description },
      {
        name: "keywords",
        content:
          "Paipote, cultura Paipote, Uniendo Barrios, agrupación cultural Paipote, Atacama, Copiapó, emprendedores Paipote, noticias Paipote, historia Paipote",
      },
      { property: "og:title", content: `${title} | Uniendo Barrios – Paipote` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "es_CL" },
      { property: "og:site_name", content: site.name },
      { property: "og:image", content: fullImage },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: `${title} | Uniendo Barrios – Paipote` },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: fullImage },
    ],
  };
}

import { z } from "zod";
import { SITE_CONFIG } from "@/config/site";
import { slugify } from "@/lib/community";

export const ECONOMIC_SECTORS = [
  "Estación Paipote",
  "Paipote",
  "Copiapó",
  "Tierra Amarilla",
] as const;

export type EconomicSector = (typeof ECONOMIC_SECTORS)[number];

export const ECONOMIC_AD_STATUSES = [
  "pendiente",
  "aprobado",
  "pausado",
  "rechazado",
] as const;

export type EconomicAdStatus = (typeof ECONOMIC_AD_STATUSES)[number];

export type EconomicCategory = {
  id: string;
  name: string;
  slug: string;
  icon: string;
  sort_order: number;
};

export type EconomicUserProfile = {
  id: string;
  email: string;
  full_name: string;
  avatar_url?: string | null;
  role: "usuario" | "admin";
};

export type EconomicAd = {
  id: string;
  user_id: string;
  category_id: string;
  title: string;
  description: string;
  price: number | null;
  sector: EconomicSector;
  contact_phone: string;
  images: string[];
  status: EconomicAdStatus;
  is_featured: boolean;
  expires_at: string;
  created_at: string;
  updated_at: string;
  author_name?: string;
  author_avatar?: string | null;
};

export type EconomicAdReport = {
  id: string;
  ad_id: string;
  reason: string;
  details: string;
  created_at: string;
};

export type EconomicPortalData = {
  mode: "server-sql" | "local";
  categories: EconomicCategory[];
  ads: EconomicAd[];
  reports: EconomicAdReport[];
};

const LOCAL_ECONOMICOS_KEY = "ub_economicos_v1";

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    const s = window.localStorage;
    if (!s || typeof s.getItem !== "function" || typeof s.setItem !== "function") return null;
    return s;
  } catch {
    return null;
  }
}

function apiUrl(query: string): string {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
  return `${base}/api/economicos.php?${query}`;
}

export function googleLoginRedirectUrl(): string {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
  return `${base}/api/auth-google.php`;
}

async function fetchApiJson<T>(
  query: string,
  init?: RequestInit,
): Promise<{ available: true; status: number; data: T } | { available: false }> {
  if (typeof window === "undefined" || typeof fetch !== "function") {
    return { available: false };
  }
  try {
    const res = await fetch(apiUrl(query), {
      credentials: "include",
      ...init,
      headers: {
        ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(init?.headers ?? {}),
      },
    });
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      return { available: false };
    }
    const data = (await res.json()) as T;
    return { available: true, status: res.status, data };
  } catch {
    return { available: false };
  }
}

export const DEFAULT_ECONOMIC_CATEGORIES: EconomicCategory[] = [
  { id: "cat-vehiculos", name: "Vehículos", slug: "vehiculos", icon: "car", sort_order: 0 },
  {
    id: "cat-propiedades",
    name: "Propiedades y Arriendos",
    slug: "propiedades-y-arriendos",
    icon: "home",
    sort_order: 1,
  },
  { id: "cat-empleos", name: "Empleos", slug: "empleos", icon: "briefcase", sort_order: 2 },
  {
    id: "cat-servicios",
    name: "Servicios y Oficios",
    slug: "servicios-y-oficios",
    icon: "wrench",
    sort_order: 3,
  },
  {
    id: "cat-compraventa",
    name: "Compra y Venta",
    slug: "compra-y-venta",
    icon: "shopping-bag",
    sort_order: 4,
  },
  {
    id: "cat-emprendimientos",
    name: "Emprendimientos Locales",
    slug: "emprendimientos-locales",
    icon: "store",
    sort_order: 5,
  },
  { id: "cat-mascotas", name: "Mascotas", slug: "mascotas", icon: "paw-print", sort_order: 6 },
  { id: "cat-otros", name: "Otros", slug: "otros", icon: "tag", sort_order: 7 },
];

export function createSeedEconomicos(): Omit<EconomicPortalData, "mode"> {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
  const expires = new Date(now.getTime() + 30 * 86_400_000).toISOString();

  return {
    categories: DEFAULT_ECONOMIC_CATEGORIES,
    ads: [
      {
        id: "ad-destacado-uniendo-barrios",
        user_id: "seed-admin",
        category_id: "cat-emprendimientos",
        title: "Espacio Destacado para Emprendedores de Estación Paipote",
        description:
          "Difunde tu pyme, oficio o emprendimiento local ante vecinos de Estación Paipote, Paipote, Copiapó y Tierra Amarilla.\n\nPublica gratis con tu cuenta de Gmail o escríbenos por WhatsApp para destacar tu aviso comunitario junto a Agrupación Cultural Uniendo Barrios.",
        price: null,
        sector: "Estación Paipote",
        contact_phone: `+${SITE_CONFIG.whatsapp}`,
        images: [SITE_CONFIG.defaultBanner],
        status: "aprobado",
        is_featured: true,
        expires_at: expires,
        created_at: daysAgo(1),
        updated_at: daysAgo(1),
        author_name: "Agrupación Uniendo Barrios",
        author_avatar: SITE_CONFIG.logo,
      },
      {
        id: "ad-servicios-gasfiteria",
        user_id: "seed-admin",
        category_id: "cat-servicios",
        title: "Gasfitería y reparaciones domiciliarias en Paipote y Copiapó",
        description:
          "Instalación de calefont, destape de cañerías, cambios de llaves y reparaciones de emergencia a domicilio en Estación Paipote, Paipote y Copiapó.\n\nPresupuesto sin compromiso por WhatsApp. Atención de lunes a sábado.",
        price: 25000,
        sector: "Paipote",
        contact_phone: `+${SITE_CONFIG.whatsapp}`,
        images: [],
        status: "aprobado",
        is_featured: false,
        expires_at: expires,
        created_at: daysAgo(2),
        updated_at: daysAgo(2),
        author_name: "Agrupación Uniendo Barrios",
      },
      {
        id: "ad-flete-regional",
        user_id: "seed-admin",
        category_id: "cat-vehiculos",
        title: "Fletes y traslados Copiapó – Estación Paipote – Tierra Amarilla",
        description:
          "Servicio de flete en camioneta amplia para mudanzas pequeñas, materiales de construcción y encomiendas locales.\n\nPuntualidad y tarifa justa para vecinos del sector.",
        price: 18000,
        sector: "Copiapó",
        contact_phone: `+${SITE_CONFIG.whatsapp}`,
        images: [],
        status: "aprobado",
        is_featured: false,
        expires_at: expires,
        created_at: daysAgo(3),
        updated_at: daysAgo(3),
        author_name: "Agrupación Uniendo Barrios",
      },
      {
        id: "ad-panaderia-tierra-amarilla",
        user_id: "seed-admin",
        category_id: "cat-emprendimientos",
        title: "Pan amasado y empanadas caseras a pedido los fines de semana",
        description:
          "Elaboración artesanal cada sábado y domingo: pan amasado tibio, empanadas de pino al horno y sopaipillas.\n\nEntregas coordinadas en Tierra Amarilla y Estación Paipote.",
        price: 2200,
        sector: "Tierra Amarilla",
        contact_phone: `+${SITE_CONFIG.whatsapp}`,
        images: [],
        status: "aprobado",
        is_featured: false,
        expires_at: expires,
        created_at: daysAgo(4),
        updated_at: daysAgo(4),
        author_name: "Agrupación Uniendo Barrios",
      },
    ],
    reports: [],
  };
}

function readLocalEconomicos(): Omit<EconomicPortalData, "mode"> {
  const storage = getStorage();
  if (!storage) return createSeedEconomicos();
  try {
    const raw = storage.getItem(LOCAL_ECONOMICOS_KEY);
    if (!raw) return createSeedEconomicos();
    const parsed = JSON.parse(raw) as Partial<Omit<EconomicPortalData, "mode">>;
    const seed = createSeedEconomicos();
    return {
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length
          ? parsed.categories
          : seed.categories,
      ads: Array.isArray(parsed.ads) ? parsed.ads : seed.ads,
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    };
  } catch {
    return createSeedEconomicos();
  }
}

function writeLocalEconomicos(store: Omit<EconomicPortalData, "mode">) {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(LOCAL_ECONOMICOS_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function normalizeChileanWhatsApp(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (/^569\d{8}$/.test(digits)) return `+${digits}`;
  if (/^9\d{8}$/.test(digits)) return `+56${digits}`;
  if (/^09\d{8}$/.test(digits)) return `+56${digits.slice(1)}`;
  return null;
}

export function formatCLP(price: number | null | undefined): string {
  if (price === null || price === undefined || Number.isNaN(Number(price))) {
    return "A convenir";
  }
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Number(price));
}

export function economicAdWhatsAppUrl(ad: Pick<EconomicAd, "contact_phone" | "title">): string {
  const digits = ad.contact_phone.replace(/\D/g, "");
  const cleanPhone = /^569\d{8}$/.test(digits) ? digits : SITE_CONFIG.whatsapp;
  const msg = `Hola, vi tu aviso "${ad.title}" en Los Económicos de Uniendo Barrios (uniendobarrios.cl) y me gustaría consultar.`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
}

export const economicAdFormSchema = z.object({
  category_id: z.string().min(1, "Selecciona una categoría."),
  title: z
    .string()
    .trim()
    .min(3, "El título debe tener al menos 3 caracteres.")
    .max(80, "El título puede tener máximo 80 caracteres."),
  description: z
    .string()
    .trim()
    .min(10, "Describe tu aviso con al menos 10 caracteres.")
    .max(3000, "La descripción es demasiado larga."),
  price: z.number().min(0, "El precio no puede ser negativo.").nullable(),
  sector: z.enum(ECONOMIC_SECTORS, { message: "Selecciona un sector válido." }),
  contact_phone: z
    .string()
    .trim()
    .transform((v) => normalizeChileanWhatsApp(v) ?? "")
    .refine((v) => /^\+569\d{8}$/.test(v), {
      message: "Ingresa un número WhatsApp chileno válido (ej. +56912345678).",
    }),
  images: z.array(z.string().max(2_000_000)).max(3, "Máximo 3 fotografías por aviso.").default([]),
});

export type EconomicAdFormPayload = z.input<typeof economicAdFormSchema>;

// ===== GOOGLE OAUTH (GMAIL) DIRECTO EN EL SERVIDOR =====

export async function getGoogleAuthState(): Promise<{
  user: EconomicUserProfile | null;
  googleOAuthConfigured: boolean;
}> {
  const api = await fetchApiJson<{
    ok: boolean;
    user?: EconomicUserProfile | null;
    google_oauth_configured?: boolean;
  }>("action=me", { method: "GET" });

  if (api.available && api.data.ok) {
    return {
      user: api.data.user ?? null,
      googleOAuthConfigured: Boolean(api.data.google_oauth_configured),
    };
  }
  return { user: null, googleOAuthConfigured: false };
}

export async function signOutGmail(): Promise<void> {
  await fetchApiJson("action=logout", { method: "POST" });
}

// ===== SUBIDA DE IMÁGENES AL SERVIDOR (/uploads/economicos/) =====

export async function uploadEconomicAdImage(file: File): Promise<{ url: string }> {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    throw new Error("Solo se permiten imágenes JPG, PNG o WebP.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Cada imagen debe pesar máximo 5 MB.");
  }

  const optimized = await compressEconomicImage(file, 1280);
  const form = new FormData();
  form.append("file", optimized.blob, `aviso.${optimized.ext}`);

  const api = await fetchApiJson<{ ok: boolean; url?: string; error?: string }>(
    "action=upload_image",
    { method: "POST", body: form },
  );

  if (api.available) {
    if (!api.data.ok || !api.data.url) {
      throw new Error(api.data.error ?? "No pudimos subir la imagen al servidor.");
    }
    return { url: api.data.url };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No pudimos procesar la imagen."));
    reader.readAsDataURL(optimized.blob);
  });
  return { url: dataUrl };
}

async function compressEconomicImage(
  file: File,
  maxWidth = 1280,
): Promise<{ blob: Blob; ext: string; contentType: string }> {
  if (typeof window === "undefined") {
    return { blob: file, ext: "jpg", contentType: file.type || "image/jpeg" };
  }
  return new Promise((resolve) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({ blob: file, ext: "jpg", contentType: file.type || "image/jpeg" });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size < file.size) {
            resolve({ blob, ext: "webp", contentType: "image/webp" });
          } else {
            resolve({
              blob: file,
              ext: file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg",
              contentType: file.type || "image/jpeg",
            });
          }
        },
        "image/webp",
        0.82,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve({ blob: file, ext: "jpg", contentType: file.type || "image/jpeg" });
    };
    img.src = objUrl;
  });
}

// ===== CONSULTAS PÚBLICAS Y DE USUARIO =====

export async function fetchPublicEconomicos(): Promise<{
  mode: "server-sql" | "local";
  categories: EconomicCategory[];
  ads: EconomicAd[];
}> {
  const api = await fetchApiJson<{
    ok: boolean;
    categories?: EconomicCategory[];
    ads?: EconomicAd[];
  }>("action=public", { method: "GET" });

  if (api.available && api.data.ok) {
    return {
      mode: "server-sql",
      categories: api.data.categories ?? [],
      ads: api.data.ads ?? [],
    };
  }

  const local = readLocalEconomicos();
  const nowMs = Date.now();
  return {
    mode: "local",
    categories: [...local.categories].sort((a, b) => a.sort_order - b.sort_order),
    ads: local.ads
      .filter((a) => a.status === "aprobado" && Date.parse(a.expires_at) > nowMs)
      .sort(
        (a, b) =>
          Number(b.is_featured) - Number(a.is_featured) ||
          Date.parse(b.created_at) - Date.parse(a.created_at),
      ),
  };
}

export async function fetchEconomicAdById(id: string): Promise<{
  ad: EconomicAd | null;
  categories: EconomicCategory[];
  related: EconomicAd[];
}> {
  const api = await fetchApiJson<{
    ok: boolean;
    ad?: EconomicAd | null;
    categories?: EconomicCategory[];
    related?: EconomicAd[];
  }>(`action=detail&id=${encodeURIComponent(id)}`, { method: "GET" });

  if (api.available && api.data.ok) {
    return {
      ad: api.data.ad ?? null,
      categories: api.data.categories ?? [],
      related: api.data.related ?? [],
    };
  }

  const data = await fetchPublicEconomicos();
  const ad = data.ads.find((a) => a.id === id) ?? null;
  const related = ad
    ? data.ads
        .filter((item) => item.id !== ad.id && item.category_id === ad.category_id)
        .slice(0, 3)
    : [];
  return { ad, categories: data.categories, related };
}

export async function fetchMyEconomicAds(): Promise<EconomicAd[]> {
  const api = await fetchApiJson<{ ok: boolean; ads?: EconomicAd[] }>("action=my_ads", {
    method: "GET",
  });
  if (api.available && api.data.ok) {
    return api.data.ads ?? [];
  }
  return [];
}

export async function saveUserEconomicAd(input: {
  id?: string;
  payload: EconomicAdFormPayload;
  asAdmin?: boolean;
}): Promise<{ ok: true }> {
  const parsed = economicAdFormSchema.parse(input.payload);
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=save_ad", {
    method: "POST",
    body: JSON.stringify({
      ...(input.id ? { id: input.id } : {}),
      ...parsed,
    }),
  });

  if (api.available) {
    if (!api.data.ok) {
      throw new Error(api.data.error ?? "No pudimos guardar el aviso.");
    }
    return { ok: true };
  }

  // Fallback local solo para desarrollo sin PHP
  const local = readLocalEconomicos();
  const nowIso = new Date().toISOString();
  const expiresIso = new Date(Date.now() + 30 * 86_400_000).toISOString();
  if (input.id) {
    local.ads = local.ads.map((a) =>
      a.id === input.id ? { ...a, ...parsed, updated_at: nowIso } : a,
    );
  } else {
    local.ads = [
      {
        id: crypto.randomUUID(),
        user_id: "local-admin",
        ...parsed,
        status: input.asAdmin ? "aprobado" : "pendiente",
        is_featured: false,
        expires_at: expiresIso,
        created_at: nowIso,
        updated_at: nowIso,
        author_name: "Administración Uniendo Barrios",
      },
      ...local.ads,
    ];
  }
  writeLocalEconomicos(local);
  return { ok: true };
}

export async function updateUserAdStatus(id: string, status: "pausado" | "aprobado"): Promise<void> {
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=user_status", {
    method: "POST",
    body: JSON.stringify({ id, status }),
  });
  if (api.available) {
    if (!api.data.ok) throw new Error(api.data.error ?? "No pudimos actualizar el estado.");
    return;
  }
  const local = readLocalEconomicos();
  local.ads = local.ads.map((a) =>
    a.id === id ? { ...a, status, updated_at: new Date().toISOString() } : a,
  );
  writeLocalEconomicos(local);
}

export async function deleteUserEconomicAd(id: string): Promise<void> {
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=delete_ad", {
    method: "POST",
    body: JSON.stringify({ id }),
  });
  if (api.available) {
    if (!api.data.ok) throw new Error(api.data.error ?? "No pudimos eliminar el aviso.");
    return;
  }
  const local = readLocalEconomicos();
  local.ads = local.ads.filter((a) => a.id !== id);
  writeLocalEconomicos(local);
}

export async function reportEconomicAd(input: {
  adId: string;
  reason: string;
  details?: string;
}): Promise<{ ok: true }> {
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=report", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (api.available) {
    if (!api.data.ok) throw new Error(api.data.error ?? "No pudimos enviar el reporte.");
    return { ok: true };
  }
  const local = readLocalEconomicos();
  local.reports = [
    {
      id: crypto.randomUUID(),
      ad_id: input.adId,
      reason: input.reason,
      details: input.details ?? "",
      created_at: new Date().toISOString(),
    },
    ...local.reports,
  ];
  writeLocalEconomicos(local);
  return { ok: true };
}

// ===== MODERACIÓN ADMIN =====

export async function fetchAdminEconomicos(): Promise<EconomicPortalData> {
  const api = await fetchApiJson<{
    ok: boolean;
    categories?: EconomicCategory[];
    ads?: EconomicAd[];
    reports?: EconomicAdReport[];
    error?: string;
  }>("action=admin_list", { method: "GET" });

  if (api.available) {
    if (!api.data.ok) throw new Error(api.data.error ?? "Acceso restringido.");
    return {
      mode: "server-sql",
      categories: api.data.categories ?? [],
      ads: api.data.ads ?? [],
      reports: api.data.reports ?? [],
    };
  }

  const local = readLocalEconomicos();
  return {
    mode: "local",
    categories: [...local.categories].sort((a, b) => a.sort_order - b.sort_order),
    ads: [...local.ads].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    reports: local.reports,
  };
}

export async function adminModerateEconomicAd(input: {
  id: string;
  status?: EconomicAdStatus;
  is_featured?: boolean;
}): Promise<void> {
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=admin_moderate", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (api.available) {
    if (!api.data.ok) throw new Error(api.data.error ?? "No pudimos actualizar el aviso.");
    return;
  }
  const local = readLocalEconomicos();
  local.ads = local.ads.map((a) =>
    a.id === input.id ? { ...a, ...input, updated_at: new Date().toISOString() } : a,
  );
  writeLocalEconomicos(local);
}

export async function adminDeleteEconomicAd(id: string): Promise<void> {
  return deleteUserEconomicAd(id);
}

export async function adminSaveEconomicCategory(input: {
  id?: string;
  name: string;
  icon: string;
}): Promise<void> {
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=admin_save_category", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (api.available) {
    if (!api.data.ok) throw new Error(api.data.error ?? "No pudimos guardar la categoría.");
    return;
  }
  const local = readLocalEconomicos();
  const slug = slugify(input.name);
  if (input.id) {
    local.categories = local.categories.map((c) =>
      c.id === input.id ? { ...c, name: input.name, slug, icon: input.icon } : c,
    );
  } else {
    local.categories = [
      ...local.categories,
      {
        id: crypto.randomUUID(),
        name: input.name,
        slug,
        icon: input.icon,
        sort_order: local.categories.length,
      },
    ];
  }
  writeLocalEconomicos(local);
}

export async function adminDeleteEconomicCategory(id: string): Promise<void> {
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=admin_delete_category", {
    method: "POST",
    body: JSON.stringify({ id }),
  });
  if (api.available) {
    if (!api.data.ok) throw new Error(api.data.error ?? "No pudimos eliminar la categoría.");
    return;
  }
  const local = readLocalEconomicos();
  local.categories = local.categories.filter((c) => c.id !== id);
  writeLocalEconomicos(local);
}

export async function adminDismissEconomicReport(id: string): Promise<void> {
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=admin_dismiss_report", {
    method: "POST",
    body: JSON.stringify({ id }),
  });
  if (api.available) {
    if (!api.data.ok) throw new Error(api.data.error ?? "No pudimos cerrar el reporte.");
    return;
  }
  const local = readLocalEconomicos();
  local.reports = local.reports.filter((r) => r.id !== id);
  writeLocalEconomicos(local);
}

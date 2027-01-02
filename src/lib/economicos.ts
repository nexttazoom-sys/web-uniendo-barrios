import { z } from "zod";
import { hasActiveAdminSession } from "@/lib/cms";
import { SITE_CONFIG } from "@/config/site";
import { slugify } from "@/lib/community";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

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
  mode: "supabase" | "local";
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
        user_id: "seed-vecino-1",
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
        author_name: "Servicios Comunitarios Paipote",
      },
      {
        id: "ad-flete-regional",
        user_id: "seed-vecino-2",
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
        author_name: "Transportes Locales Atacama",
      },
      {
        id: "ad-panaderia-tierra-amarilla",
        user_id: "seed-vecino-3",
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
        author_name: "Sabores de Barrio",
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
      categories: Array.isArray(parsed.categories) && parsed.categories.length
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

// ===== GOOGLE OAUTH (GMAIL) AUTHENTICATION =====

export async function getGoogleUserProfile(): Promise<EconomicUserProfile | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const { data: sessionData } = await sb.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) return null;

  const { data: profile } = await sb
    .from("profiles")
    .select("id, email, full_name, avatar_url, role")
    .eq("id", user.id)
    .maybeSingle();

  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const fallbackName =
    (typeof meta?.["full_name"] === "string" && meta["full_name"]) ||
    (typeof meta?.["name"] === "string" && meta["name"]) ||
    user.email?.split("@")[0] ||
    "Vecino";
  const fallbackAvatar =
    (typeof meta?.["avatar_url"] === "string" && meta["avatar_url"]) ||
    (typeof meta?.["picture"] === "string" && meta["picture"]) ||
    null;

  return {
    id: user.id,
    email: profile?.email ?? user.email ?? "",
    full_name: profile?.full_name || fallbackName,
    avatar_url: profile?.avatar_url ?? fallbackAvatar,
    role: profile?.role === "admin" ? "admin" : "usuario",
  };
}

export async function signInWithGmail(redirectPath = "/economicos"): Promise<{
  ok: boolean;
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb) {
    return {
      ok: false,
      error:
        "Para activar el inicio de sesión con Gmail primero conecta tu proyecto de Supabase y Google OAuth en .env.",
    };
  }

  const redirectTo =
    typeof window !== "undefined" ? `${window.location.origin}${redirectPath}` : undefined;

  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: {
      ...(redirectTo ? { redirectTo } : {}),
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error) {
    return { ok: false, error: "No pudimos iniciar sesión con Google. Inténtalo nuevamente." };
  }
  return { ok: true };
}

export async function signOutGmail(): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) {
    await sb.auth.signOut();
  }
}

// ===== IMAGE UPLOAD TO BUCKET 'economicos' =====

export async function uploadEconomicAdImage(
  file: File,
  userId: string,
): Promise<{ url: string }> {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    throw new Error("Solo se permiten imágenes JPG, PNG o WebP.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Cada imagen debe pesar máximo 5 MB.");
  }

  const optimized = await compressEconomicImage(file, 1280);
  const sb = getSupabaseClient();
  if (sb) {
    const cleanName = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${optimized.ext}`;
    const objectPath = `${userId}/${cleanName}`;
    const { error } = await sb.storage
      .from("economicos")
      .upload(objectPath, optimized.blob, { upsert: false, contentType: optimized.contentType });
    if (error) throw new Error("No pudimos subir la imagen a Storage.");
    const { data } = sb.storage.from("economicos").getPublicUrl(objectPath);
    return { url: data.publicUrl };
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

// ===== PUBLIC & USER QUERIES =====

type RawAdRow = Omit<EconomicAd, "author_name" | "author_avatar"> & {
  profiles?: { full_name?: string | null; avatar_url?: string | null } | null;
};

function mapAdRow(row: RawAdRow): EconomicAd {
  return {
    id: row.id,
    user_id: row.user_id,
    category_id: row.category_id,
    title: row.title,
    description: row.description,
    price: row.price === null || row.price === undefined ? null : Number(row.price),
    sector: row.sector,
    contact_phone: row.contact_phone,
    images: Array.isArray(row.images) ? row.images : [],
    status: row.status,
    is_featured: Boolean(row.is_featured),
    expires_at: row.expires_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    author_name: row.profiles?.full_name || "Vecino de la comunidad",
    author_avatar: row.profiles?.avatar_url ?? null,
  };
}

export async function fetchPublicEconomicos(): Promise<{
  mode: "supabase" | "local";
  categories: EconomicCategory[];
  ads: EconomicAd[];
}> {
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const [{ data: cats, error: catErr }, { data: ads, error: adErr }] = await Promise.all([
        sb.from("economic_categories").select("*").order("sort_order").order("name"),
        sb
          .from("economic_ads")
          .select("*, profiles(full_name, avatar_url)")
          .eq("status", "aprobado")
          .gt("expires_at", new Date().toISOString())
          .order("is_featured", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(200),
      ]);
      if (!catErr && !adErr) {
        return {
          mode: "supabase",
          categories: (cats ?? []) as EconomicCategory[],
          ads: ((ads ?? []) as RawAdRow[]).map(mapAdRow),
        };
      }
    } catch {
      // Fall back to local store if tables are not migrated yet
    }
  }

  const local = readLocalEconomicos();
  const nowMs = Date.now();
  const publicAds = local.ads
    .filter((a) => a.status === "aprobado" && Date.parse(a.expires_at) > nowMs)
    .sort(
      (a, b) =>
        Number(b.is_featured) - Number(a.is_featured) ||
        Date.parse(b.created_at) - Date.parse(a.created_at),
    );
  return {
    mode: "local",
    categories: [...local.categories].sort((a, b) => a.sort_order - b.sort_order),
    ads: publicAds,
  };
}

export async function fetchEconomicAdById(id: string): Promise<{
  ad: EconomicAd | null;
  categories: EconomicCategory[];
  related: EconomicAd[];
}> {
  const data = await fetchPublicEconomicos();
  let ad = data.ads.find((a) => a.id === id) ?? null;

  if (!ad) {
    const sb = getSupabaseClient();
    if (sb) {
      try {
        const { data: row } = await sb
          .from("economic_ads")
          .select("*, profiles(full_name, avatar_url)")
          .eq("id", id)
          .maybeSingle();
        if (row) ad = mapAdRow(row as RawAdRow);
      } catch {
        // Ignore
      }
    }
  }

  const related = ad
    ? data.ads.filter((item) => item.id !== ad.id && item.category_id === ad.category_id).slice(0, 3)
    : [];

  return { ad, categories: data.categories, related };
}

export async function fetchMyEconomicAds(userId: string): Promise<EconomicAd[]> {
  const sb = getSupabaseClient();
  if (!sb) return [];

  const { data, error } = await sb
    .from("economic_ads")
    .select("*, profiles(full_name, avatar_url)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw new Error("No pudimos cargar tus avisos.");
  return ((data ?? []) as RawAdRow[]).map(mapAdRow);
}

export async function saveUserEconomicAd(input: {
  id?: string;
  userId: string;
  payload: EconomicAdFormPayload;
  asAdmin?: boolean;
}): Promise<{ ok: true }> {
  const parsed = economicAdFormSchema.parse(input.payload);
  const sb = getSupabaseClient();

  if (sb && (!input.asAdmin || (await hasActiveAdminSession())?.mode === "supabase")) {
    const row = {
      category_id: parsed.category_id,
      title: parsed.title,
      description: parsed.description,
      price: parsed.price,
      sector: parsed.sector,
      contact_phone: parsed.contact_phone,
      images: parsed.images.slice(0, 3),
    };

    const res = input.id
      ? await sb.from("economic_ads").update(row).eq("id", input.id)
      : await sb.from("economic_ads").insert({
          ...row,
          user_id: input.userId,
          status: input.asAdmin ? "aprobado" : "pendiente",
          is_featured: false,
        });

    if (res.error) {
      throw new Error("No pudimos guardar el aviso. Revisa los campos e inténtalo nuevamente.");
    }
    return { ok: true };
  }

  // Local mode (admin creation/editing without Supabase connected)
  const local = readLocalEconomicos();
  const nowIso = new Date().toISOString();
  const expiresIso = new Date(Date.now() + 30 * 86_400_000).toISOString();

  if (input.id) {
    local.ads = local.ads.map((a) =>
      a.id === input.id
        ? {
            ...a,
            category_id: parsed.category_id,
            title: parsed.title,
            description: parsed.description,
            price: parsed.price,
            sector: parsed.sector,
            contact_phone: parsed.contact_phone,
            images: parsed.images.slice(0, 3),
            updated_at: nowIso,
          }
        : a,
    );
  } else {
    local.ads = [
      {
        id: crypto.randomUUID(),
        user_id: input.userId,
        category_id: parsed.category_id,
        title: parsed.title,
        description: parsed.description,
        price: parsed.price,
        sector: parsed.sector,
        contact_phone: parsed.contact_phone,
        images: parsed.images.slice(0, 3),
        status: input.asAdmin ? "aprobado" : "pendiente",
        is_featured: false,
        expires_at: expiresIso,
        created_at: nowIso,
        updated_at: nowIso,
        author_name: input.asAdmin ? "Administración Uniendo Barrios" : "Vecino",
      },
      ...local.ads,
    ];
  }
  writeLocalEconomicos(local);
  return { ok: true };
}

export async function updateUserAdStatus(id: string, status: "pausado" | "aprobado"): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb.from("economic_ads").update({ status }).eq("id", id);
    if (error) throw new Error("No pudimos cambiar el estado del aviso.");
    return;
  }
  const local = readLocalEconomicos();
  local.ads = local.ads.map((a) =>
    a.id === id ? { ...a, status, updated_at: new Date().toISOString() } : a,
  );
  writeLocalEconomicos(local);
}

export async function deleteUserEconomicAd(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) {
    const { error } = await sb.from("economic_ads").delete().eq("id", id);
    if (error) throw new Error("No pudimos eliminar el aviso.");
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
  const reason = input.reason.trim();
  const details = (input.details ?? "").trim().slice(0, 1000);
  if (reason.length < 3) throw new Error("Selecciona un motivo para el reporte.");

  const sb = getSupabaseClient();
  if (sb) {
    const { data: sessionData } = await sb.auth.getSession();
    const { error } = await sb.from("economic_ad_reports").insert({
      ad_id: input.adId,
      reason,
      details,
      reporter_id: sessionData.session?.user?.id ?? null,
    });
    if (!error) return { ok: true };
  }

  const local = readLocalEconomicos();
  local.reports = [
    {
      id: crypto.randomUUID(),
      ad_id: input.adId,
      reason,
      details,
      created_at: new Date().toISOString(),
    },
    ...local.reports,
  ];
  writeLocalEconomicos(local);
  return { ok: true };
}

// ===== ADMIN MODERATION & CATEGORY MANAGEMENT =====

export async function fetchAdminEconomicos(): Promise<EconomicPortalData> {
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    const [{ data: cats, error: catErr }, { data: ads, error: adErr }, { data: reps }] =
      await Promise.all([
        sb.from("economic_categories").select("*").order("sort_order").order("name"),
        sb
          .from("economic_ads")
          .select("*, profiles(full_name, avatar_url)")
          .order("created_at", { ascending: false })
          .limit(200),
        sb
          .from("economic_ad_reports")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
      ]);
    if (!catErr && !adErr) {
      return {
        mode: "supabase",
        categories: (cats ?? []) as EconomicCategory[],
        ads: ((ads ?? []) as RawAdRow[]).map(mapAdRow),
        reports: (reps ?? []) as EconomicAdReport[],
      };
    }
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
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const patch: Partial<Pick<EconomicAd, "status" | "is_featured">> = {};
  if (input.status !== undefined) patch.status = input.status;
  if (input.is_featured !== undefined) patch.is_featured = input.is_featured;

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    const { error } = await sb.from("economic_ads").update(patch).eq("id", input.id);
    if (error) throw new Error("No pudimos actualizar el aviso en Supabase.");
    return;
  }

  const local = readLocalEconomicos();
  local.ads = local.ads.map((a) =>
    a.id === input.id ? { ...a, ...patch, updated_at: new Date().toISOString() } : a,
  );
  writeLocalEconomicos(local);
}

export async function adminDeleteEconomicAd(id: string): Promise<void> {
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    const { error } = await sb.from("economic_ads").delete().eq("id", id);
    if (error) throw new Error("No pudimos eliminar el aviso.");
    return;
  }

  const local = readLocalEconomicos();
  local.ads = local.ads.filter((a) => a.id !== id);
  local.reports = local.reports.filter((r) => r.ad_id !== id);
  writeLocalEconomicos(local);
}

export async function adminSaveEconomicCategory(input: {
  id?: string;
  name: string;
  icon: string;
}): Promise<void> {
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const name = input.name.trim();
  const slug = slugify(name);
  const icon = input.icon.trim() || "tag";
  if (name.length < 2 || !slug) throw new Error("Ingresa un nombre de categoría válido.");

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    const res = input.id
      ? await sb.from("economic_categories").update({ name, slug, icon }).eq("id", input.id)
      : await sb.from("economic_categories").insert({ name, slug, icon, sort_order: 99 });
    if (res.error) throw new Error("No pudimos guardar la categoría (revisa si ya existe).");
    return;
  }

  const local = readLocalEconomicos();
  if (input.id) {
    local.categories = local.categories.map((c) =>
      c.id === input.id ? { ...c, name, slug, icon } : c,
    );
  } else {
    if (local.categories.some((c) => c.slug === slug)) {
      throw new Error("Ya existe una categoría con ese nombre.");
    }
    local.categories = [
      ...local.categories,
      { id: crypto.randomUUID(), name, slug, icon, sort_order: local.categories.length },
    ];
  }
  writeLocalEconomicos(local);
}

export async function adminDeleteEconomicCategory(id: string): Promise<void> {
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    const { error } = await sb.from("economic_categories").delete().eq("id", id);
    if (error) {
      throw new Error(
        "No pudimos eliminar la categoría. Asegúrate de que no tenga avisos asociados.",
      );
    }
    return;
  }

  const local = readLocalEconomicos();
  if (local.ads.some((a) => a.category_id === id)) {
    throw new Error("No puedes eliminar una categoría que todavía tiene avisos asociados.");
  }
  local.categories = local.categories.filter((c) => c.id !== id);
  writeLocalEconomicos(local);
}

export async function adminDismissEconomicReport(id: string): Promise<void> {
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    const { error } = await sb.from("economic_ad_reports").delete().eq("id", id);
    if (error) throw new Error("No pudimos cerrar el reporte.");
    return;
  }

  const local = readLocalEconomicos();
  local.reports = local.reports.filter((r) => r.id !== id);
  writeLocalEconomicos(local);
}

export function isGoogleAuthAvailable(): boolean {
  return isSupabaseConfigured();
}

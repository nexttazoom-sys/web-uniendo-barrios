import { z } from "zod";
import { SITE_CONFIG } from "@/config/site";
import {
  bannerIsActive,
  contactSchema,
  tables,
  type ContactSubmission,
  type ContentRecord,
  type ContentTable,
  type PublicContent,
} from "./community";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";

const LOCAL_STORE_KEY = "ub_cms_store_v1";
const LOCAL_SESSION_KEY = "ub_admin_session_v1";
const LOGIN_ATTEMPTS_KEY = "ub_login_attempts_v1";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;

// SHA-256 digests for fixed zero-DB login (overridable via env vars)
const FIXED_USER_HASH =
  import.meta.env["VITE_ADMIN_USER_HASH"] ||
  "869d1c9e85778dd6a2a73383e5cbaa894cb1ce211467c2c1e4b4116691ac435e";
const FIXED_PASS_HASH =
  import.meta.env["VITE_ADMIN_PASS_HASH"] ||
  "a32fa0701b20480bcdadabc6c555f6dc6be6dba75d35520ff101a63268f3e049";

function getStorage(): Storage | null {
  try {
    if (
      typeof window !== "undefined" &&
      window.localStorage &&
      typeof window.localStorage.getItem === "function"
    ) {
      return window.localStorage;
    }
  } catch {
    // Storage blocked
  }
  return null;
}

export type AdminMode = "supabase" | "local";

export type AdminSession = {
  mode: AdminMode;
  username: string;
  expiresAt: number;
};

export type AdminData = {
  mode: AdminMode;
  content: PublicContent;
  messages: ContactSubmission[];
  signedUrls: Record<string, string>;
};

type LocalStore = {
  content: PublicContent;
  messages: ContactSubmission[];
};

const authListeners = new Set<() => void>();

function notifyAuthChange() {
  authListeners.forEach((fn) => fn());
}

export function onAdminAuthChange(listener: () => void) {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

export function createSeedStore(): LocalStore {
  const created = "2026-01-01T12:00:00.000Z";
  return {
    content: {
      banners: [
        {
          id: "00000000-0000-4000-8000-000000000101",
          title: "Rescatando la memoria de Paipote",
          label: "ENCUENTRO COMUNITARIO",
          body: "Conociendo y rescatando la memoria, la historia y la identidad de Paipote. Juntos reconociéndolos en la historia.",
          link: "/eventos/rescatando-la-memoria-de-paipote",
          emoji: "",
          image: SITE_CONFIG.defaultAfiche,
          sort_order: 0,
          active: true,
          starts_at: null,
          ends_at: null,
          status: "published",
          publish_at: created,
          created_at: created,
        },
        {
          id: "00000000-0000-4000-8000-000000000102",
          title: "Inscripciones abiertas: Cursos y Talleres 2027",
          label: "APRENDEMOS EN COMUNIDAD",
          body: "Nuevas oportunidades para crear, aprender y compartir en música, danza, arte, teatro y deporte en Paipote.",
          link: "/eventos",
          emoji: "🎭",
          image: SITE_CONFIG.defaultBanner,
          sort_order: 1,
          active: true,
          starts_at: null,
          ends_at: null,
          status: "published",
          publish_at: created,
          created_at: created,
        },
        {
          id: "00000000-0000-4000-8000-000000000103",
          title: "Oferta de temporada",
          label: "SÚMATE A UNIENDO BARRIOS",
          body: "Promociones especiales para familias y grupos en nuestros talleres comunitarios. ¡Cupos limitados!",
          link: "/contacto",
          emoji: "🎁",
          image: SITE_CONFIG.defaultBanner,
          sort_order: 2,
          active: true,
          starts_at: null,
          ends_at: null,
          status: "published",
          publish_at: created,
          created_at: created,
        },
      ],
      events: [
        {
          id: "00000000-0000-4000-8000-000000000201",
          title: "Rescatando la memoria de Paipote",
          slug: "rescatando-la-memoria-de-paipote",
          body: "Conociendo y rescatando la memoria, la historia y la identidad de Paipote. Juntos reconociéndolos en la historia.\n\nTe esperamos para compartir un encuentro comunitario abierto a todas las familias y agrupaciones de Paipote.",
          category: "Encuentro comunitario",
          event_date: "2026-12-28",
          event_time: "19:00",
          location: "Centro Comunitario, Paipote",
          image: SITE_CONFIG.defaultAfiche,
          gallery: [SITE_CONFIG.defaultAfiche],
          sponsors: "Kinross",
          sort_order: 0,
          status: "published",
          publish_at: created,
          created_at: created,
        },
      ],
      news: [
        {
          id: "00000000-0000-4000-8000-000000000301",
          title: "Un encuentro con la memoria de nuestro Paipote",
          slug: "un-encuentro-con-la-memoria",
          body: "Este 28 de diciembre nos reunimos en el Centro Comunitario para reconocer nuestra historia y compartir la identidad que nos une.\n\nEl encuentro cuenta con el auspicio de **Kinross** y la participación de las agrupaciones comunitarias de Paipote.",
          category: "Cultura",
          image: SITE_CONFIG.defaultAfiche,
          gallery: [SITE_CONFIG.defaultAfiche],
          youtube_url: "",
          sort_order: 0,
          status: "published",
          publish_at: "2026-12-09T12:00:00.000Z",
          created_at: "2026-12-09T12:00:00.000Z",
        },
      ],
      videos: [],
      collaborators: [
        {
          id: "00000000-0000-4000-8000-000000000501",
          title: "Kalambrester United Fútbol Club",
          category: "Agrupación fundadora",
          image: "",
          sort_order: 0,
          status: "published",
          publish_at: created,
          created_at: created,
        },
        {
          id: "00000000-0000-4000-8000-000000000502",
          title: "Kinross",
          category: "Auspiciador",
          image: "",
          sort_order: 1,
          status: "published",
          publish_at: created,
          created_at: created,
        },
      ],
    },
    messages: [],
  };
}

function readLocalStore(): LocalStore {
  const storage = getStorage();
  if (!storage) return createSeedStore();
  try {
    const raw = storage.getItem(LOCAL_STORE_KEY);
    if (!raw) {
      const seed = createSeedStore();
      storage.setItem(LOCAL_STORE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    const seed = createSeedStore();
    return {
      content: {
        banners: parsed.content?.banners ?? seed.content.banners,
        events: parsed.content?.events ?? seed.content.events,
        news: parsed.content?.news ?? seed.content.news,
        videos: parsed.content?.videos ?? seed.content.videos,
        collaborators: parsed.content?.collaborators ?? seed.content.collaborators,
      },
      messages: parsed.messages ?? [],
    };
  } catch {
    return createSeedStore();
  }
}

function writeLocalStore(store: LocalStore) {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportLocalStoreJson(): string {
  return JSON.stringify(readLocalStore(), null, 2);
}

export function importLocalStoreJson(jsonText: string): void {
  const parsed = JSON.parse(jsonText) as Partial<LocalStore>;
  if (!parsed || typeof parsed !== "object" || !parsed.content) {
    throw new Error("El archivo JSON no tiene el formato esperado.");
  }
  const seed = createSeedStore();
  const next: LocalStore = {
    content: {
      banners: Array.isArray(parsed.content.banners) ? parsed.content.banners : seed.content.banners,
      events: Array.isArray(parsed.content.events) ? parsed.content.events : seed.content.events,
      news: Array.isArray(parsed.content.news) ? parsed.content.news : seed.content.news,
      videos: Array.isArray(parsed.content.videos) ? parsed.content.videos : seed.content.videos,
      collaborators: Array.isArray(parsed.content.collaborators)
        ? parsed.content.collaborators
        : seed.content.collaborators,
    },
    messages: Array.isArray(parsed.messages) ? parsed.messages : [],
  };
  writeLocalStore(next);
}

function isDirectUrl(path: string) {
  return (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("/") ||
    path.startsWith("data:")
  );
}

function normalizeImagePath(path: string) {
  return path ? path.trim() : "";
}

export async function sha256Hex(value: string): Promise<string> {
  const enc = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function readFailedAttempts(): number[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(LOGIN_ATTEMPTS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    const now = Date.now();
    return arr.filter((t): t is number => typeof t === "number" && now - t < LOGIN_WINDOW_MS);
  } catch {
    return [];
  }
}

function recordFailedAttempt() {
  const storage = getStorage();
  if (!storage) return;
  const recent = readFailedAttempts();
  recent.push(Date.now());
  try {
    storage.setItem(LOGIN_ATTEMPTS_KEY, JSON.stringify(recent));
  } catch {
    // Ignore storage quota errors
  }
}

function clearFailedAttempts() {
  const storage = getStorage();
  if (!storage) return;
  storage.removeItem(LOGIN_ATTEMPTS_KEY);
}

export function getLocalAdminSession(): AdminSession | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as AdminSession;
    if (!session || typeof session.expiresAt !== "number" || session.expiresAt <= Date.now()) {
      storage.removeItem(LOCAL_SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function hasActiveAdminSession(): Promise<AdminSession | null> {
  const localSession = getLocalAdminSession();
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data } = await sb.auth.getSession();
      if (data.session) {
        return {
          mode: "supabase",
          username: localSession?.username || "Administrador",
          expiresAt: (data.session.expires_at ?? 0) * 1000 || Date.now() + SESSION_TTL_MS,
        };
      }
    } catch {
      // Fallback to local session
    }
  }
  return localSession;
}

export async function loginAdmin(
  usernameInput: string,
  passwordInput: string,
): Promise<{ ok: true; mode: AdminMode } | { ok: false; message: string }> {
  const username = usernameInput.trim();
  const password = passwordInput;

  if (readFailedAttempts().length >= LOGIN_MAX_ATTEMPTS) {
    return {
      ok: false,
      message: "Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.",
    };
  }

  const genericError = {
    ok: false as const,
    message: "No pudimos iniciar sesión. Revisa tus datos e inténtalo nuevamente.",
  };

  if (!username || !password) {
    return genericError;
  }

  const [uHash, pHash] = await Promise.all([sha256Hex(username), sha256Hex(password)]);
  const matchesFixed = uHash === FIXED_USER_HASH && pHash === FIXED_PASS_HASH;

  // 1) If Supabase is configured, try Edge Function admin-login so RLS writes are enabled
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb.functions.invoke("admin-login", {
        body: { username, password },
      });
      if (!error && data?.ok && data.access_token && data.refresh_token) {
        const { error: setErr } = await sb.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
        });
        if (!setErr) {
          clearFailedAttempts();
          const session: AdminSession = {
            mode: "supabase",
            username,
            expiresAt: Date.now() + SESSION_TTL_MS,
          };
          getStorage()?.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
          notifyAuthChange();
          return { ok: true, mode: "supabase" };
        }
      }
    } catch {
      // If Edge Function is unavailable, continue to fixed zero-DB validation
    }
  }

  // 2) Zero-DB Fixed Credentials Validation (always works without any database)
  if (matchesFixed) {
    clearFailedAttempts();
    const session: AdminSession = {
      mode: "local",
      username,
      expiresAt: Date.now() + SESSION_TTL_MS,
    };
    getStorage()?.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
    notifyAuthChange();
    return { ok: true, mode: "local" };
  }

  recordFailedAttempt();
  return genericError;
}

export async function logoutAdmin(): Promise<void> {
  getStorage()?.removeItem(LOCAL_SESSION_KEY);
  const sb = getSupabaseClient();
  if (sb) {
    try {
      await sb.auth.signOut();
    } catch {
      // Ignore remote signout errors
    }
  }
  notifyAuthChange();
}

function filterPublishedLocal(store: LocalStore): PublicContent {
  const now = new Date().toISOString();
  const nowMs = Date.parse(now);
  const sort = (arr: ContentRecord[]) =>
    [...arr].sort((a, b) => a.sort_order - b.sort_order || Date.parse(b.publish_at) - Date.parse(a.publish_at));

  return {
    banners: sort(store.content.banners.filter((b) => bannerIsActive(b, now))),
    events: sort(
      store.content.events.filter((r) => r.status === "published" && Date.parse(r.publish_at) <= nowMs),
    ),
    news: sort(
      store.content.news.filter((r) => r.status === "published" && Date.parse(r.publish_at) <= nowMs),
    ),
    videos: sort(
      store.content.videos.filter((r) => r.status === "published" && Date.parse(r.publish_at) <= nowMs),
    ),
    collaborators: sort(
      store.content.collaborators.filter(
        (r) => r.status === "published" && Date.parse(r.publish_at) <= nowMs,
      ),
    ),
  };
}

export async function fetchPublicContent(): Promise<PublicContent> {
  const sb = getSupabaseClient();
  const session = getLocalAdminSession();

  // If the user explicitly edited in local mode without Supabase auth, reflect local store immediately
  if (!sb || session?.mode === "local") {
    return filterPublishedLocal(readLocalStore());
  }

  try {
    const result = {} as PublicContent;
    for (const table of tables) {
      const { data, error } = await sb
        .from(table)
        .select("*")
        .order("sort_order")
        .order("publish_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      result[table] = ((data ?? []) as ContentRecord[]).map((row) => {
        const cleanImage = normalizeImagePath(row.image);
        const resolvedImage =
          cleanImage && !isDirectUrl(cleanImage)
            ? sb.storage.from("community-media").getPublicUrl(cleanImage).data.publicUrl
            : cleanImage;
        const resolvedGallery = (row.gallery ?? [])
          .map((p) => {
            const clean = normalizeImagePath(p);
            if (!clean) return "";
            return isDirectUrl(clean)
              ? clean
              : sb.storage.from("community-media").getPublicUrl(clean).data.publicUrl;
          })
          .filter(Boolean);
        return { ...row, image: resolvedImage, gallery: resolvedGallery };
      });
    }
    return result;
  } catch {
    return filterPublishedLocal(readLocalStore());
  }
}

export async function submitContactForm(
  raw: z.input<typeof contactSchema>,
): Promise<{ ok: boolean; error?: string }> {
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Revisa los campos del formulario.",
    };
  }
  const { trap, ...fields } = parsed.data;
  if (trap) return { ok: true };

  const id = crypto.randomUUID();
  const submission: ContactSubmission = {
    id,
    ...fields,
    created_at: new Date().toISOString(),
  };

  let savedRemotely = false;
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { error } = await sb.from("contact_submissions").insert({ id, ...fields });
      if (!error) savedRemotely = true;
    } catch {
      // Fall back to local store
    }
  }

  // Always save to local store if not saved remotely (or when in local mode)
  if (!savedRemotely) {
    const store = readLocalStore();
    store.messages = [submission, ...store.messages];
    writeLocalStore(store);
  }

  return { ok: true };
}

export const recordSchema = z.object({
  title: z.string().trim().min(2).max(200),
  body: z.string().max(50000).optional(),
  label: z.string().max(100).optional(),
  link: z
    .string()
    .max(2000)
    .refine((v) => v.startsWith("/") && !v.startsWith("//"))
    .optional(),
  emoji: z.string().max(20).optional(),
  image: z.string().max(2_000_000).default(""),
  gallery: z.array(z.string().max(2_000_000)).max(10).optional(),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  category: z.string().max(100).optional(),
  event_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  event_time: z.string().max(20).optional(),
  location: z.string().max(300).optional(),
  sponsors: z.string().max(1000).optional(),
  youtube_url: z.string().max(2000).optional(),
  active: z.boolean().optional(),
  starts_at: z.iso.datetime({ offset: true }).nullable().optional(),
  ends_at: z.iso.datetime({ offset: true }).nullable().optional(),
  sort_order: z.number().int().min(0).max(9999).default(0),
  status: z.enum(["draft", "published"]),
  publish_at: z.iso.datetime({ offset: true }),
});

export type RecordPayload = z.infer<typeof recordSchema>;

export async function fetchAdminData(): Promise<AdminData> {
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    const result = {} as PublicContent;
    const pathsToSign = new Set<string>();

    for (const table of tables) {
      const { data, error } = await sb
        .from(table)
        .select("*")
        .order("sort_order")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error("No pudimos cargar el panel desde Supabase.");
      const rows = (data ?? []) as ContentRecord[];
      result[table] = rows;
      for (const row of rows) {
        if (row.image && !isDirectUrl(row.image)) pathsToSign.add(row.image);
        for (const p of row.gallery ?? []) {
          if (p && !isDirectUrl(p)) pathsToSign.add(p);
        }
      }
    }

    const signedUrls: Record<string, string> = {};
    if (pathsToSign.size > 0) {
      await Promise.all(
        Array.from(pathsToSign).map(async (path) => {
          const { data } = await sb.storage.from("community-media").createSignedUrl(path, 3600);
          if (data?.signedUrl) signedUrls[path] = data.signedUrl;
        }),
      );
    }

    const { data: messages } = await sb
      .from("contact_submissions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    return {
      mode: "supabase",
      content: result,
      messages: (messages ?? []) as ContactSubmission[],
      signedUrls,
    };
  }

  const store = readLocalStore();
  const sort = (arr: ContentRecord[]) =>
    [...arr].sort((a, b) => a.sort_order - b.sort_order || Date.parse(b.created_at) - Date.parse(a.created_at));

  return {
    mode: "local",
    content: {
      banners: sort(store.content.banners),
      events: sort(store.content.events),
      news: sort(store.content.news),
      videos: sort(store.content.videos),
      collaborators: sort(store.content.collaborators),
    },
    messages: store.messages,
    signedUrls: {},
  };
}

export async function saveAdminRecord(input: {
  table: ContentTable;
  id?: string;
  record: RecordPayload;
}): Promise<{ ok: true }> {
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const parsed = recordSchema.parse(input.record);

  if (input.table === "events" && (!parsed.event_date || !parsed.slug)) {
    throw new Error("Completa la fecha y el enlace.");
  }
  if (input.table === "news" && !parsed.slug) {
    throw new Error("Completa el enlace.");
  }

  const fields: Record<ContentTable, string[]> = {
    banners: [
      "title",
      "body",
      "label",
      "link",
      "emoji",
      "image",
      "sort_order",
      "active",
      "starts_at",
      "ends_at",
      "status",
      "publish_at",
    ],
    events: [
      "title",
      "slug",
      "body",
      "category",
      "event_date",
      "event_time",
      "location",
      "image",
      "gallery",
      "sponsors",
      "sort_order",
      "status",
      "publish_at",
    ],
    news: [
      "title",
      "slug",
      "body",
      "category",
      "image",
      "gallery",
      "youtube_url",
      "sort_order",
      "status",
      "publish_at",
    ],
    videos: ["title", "body", "youtube_url", "image", "sort_order", "status", "publish_at"],
    collaborators: ["title", "category", "image", "sort_order", "status", "publish_at"],
  };

  const row = Object.fromEntries(
    Object.entries(parsed).filter(([key]) => fields[input.table].includes(key)),
  );

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    const res = input.id
      ? await sb.from(input.table).update(row).eq("id", input.id)
      : await sb.from(input.table).insert(row);
    if (res.error) {
      throw new Error("No pudimos guardar. Revisa los campos y el enlace único.");
    }
    return { ok: true };
  }

  const store = readLocalStore();
  const list = store.content[input.table];

  if ((input.table === "events" || input.table === "news") && parsed.slug) {
    const duplicate = list.find((item) => item.slug === parsed.slug && item.id !== input.id);
    if (duplicate) {
      throw new Error("Ya existe otro elemento con ese mismo enlace único (slug).");
    }
  }

  if (input.id) {
    store.content[input.table] = list.map((item) =>
      item.id === input.id ? ({ ...item, ...row } as ContentRecord) : item,
    );
  } else {
    const created: ContentRecord = {
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      ...(row as Omit<ContentRecord, "id" | "created_at">),
    };
    store.content[input.table] = [created, ...list];
  }

  writeLocalStore(store);
  return { ok: true };
}

export async function reorderAdminRecords(input: {
  table: ContentTable;
  items: { id: string; sort_order: number }[];
}): Promise<{ ok: true }> {
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    for (const item of input.items) {
      const { error } = await sb
        .from(input.table)
        .update({ sort_order: item.sort_order })
        .eq("id", item.id);
      if (error) throw new Error("No pudimos actualizar el orden.");
    }
    return { ok: true };
  }

  const store = readLocalStore();
  const orderMap = new Map(input.items.map((i) => [i.id, i.sort_order]));
  store.content[input.table] = store.content[input.table].map((rec) =>
    orderMap.has(rec.id) ? { ...rec, sort_order: orderMap.get(rec.id)! } : rec,
  );
  writeLocalStore(store);
  return { ok: true };
}

export async function deleteAdminRecord(input: {
  table: ContentTable | "contact_submissions";
  id: string;
}): Promise<{ ok: true }> {
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    const { error } = await sb.from(input.table).delete().eq("id", input.id);
    if (error) throw new Error("No pudimos eliminar.");
    return { ok: true };
  }

  const store = readLocalStore();
  if (input.table === "contact_submissions") {
    store.messages = store.messages.filter((m) => m.id !== input.id);
  } else {
    store.content[input.table] = store.content[input.table].filter((r) => r.id !== input.id);
  }
  writeLocalStore(store);
  return { ok: true };
}

export async function uploadAdminMedia(input: {
  table: ContentTable;
  fileName: string;
  blob: Blob;
  contentType: string;
}): Promise<{ path: string; previewUrl: string }> {
  const session = await hasActiveAdminSession();
  if (!session) throw new Error("Acceso restringido.");

  const sb = getSupabaseClient();
  if (session.mode === "supabase" && sb) {
    const path = `${input.table}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${input.fileName}`;
    const { error } = await sb.storage
      .from("community-media")
      .upload(path, input.blob, { upsert: false, contentType: input.contentType });
    if (error) throw new Error(error.message);

    const { data } = await sb.storage.from("community-media").createSignedUrl(path, 3600);
    return { path, previewUrl: data?.signedUrl ?? "" };
  }

  // Local mode: encode optimized image as compact Data URL
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No pudimos leer la imagen."));
    reader.readAsDataURL(input.blob);
  });

  return { path: dataUrl, previewUrl: dataUrl };
}

export function isSupabaseActive(): boolean {
  return isSupabaseConfigured();
}

import { z } from "zod";
import { SITE_CONFIG } from "@/config/site";
import {
  bannerIsActive,
  contactSchema,
  type ContactSubmission,
  type ContentRecord,
  type ContentTable,
  type PublicContent,
} from "@/lib/community";

export type AdminMode = "server-sql" | "local";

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

const LOCAL_STORE_KEY = "ub_cms_store_v2";
const LEGACY_STORE_KEY = "ub_cms_store_v1";
const LOCAL_SESSION_KEY = "ub_admin_local_session_v1";
const LOGIN_ATTEMPTS_KEY = "ub_login_attempts_v1";
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const FIXED_USER_HASH =
  import.meta.env["VITE_ADMIN_USER_HASH"] ||
  "e5901d6390b21662b1008568e8f8cf053f851b66c3be65ccaa5e83a622a40687";
const FIXED_PASS_HASH =
  import.meta.env["VITE_ADMIN_PASS_HASH"] ||
  "786f89f834bf5b7d26dd8443d3247775b3cf94a395d87e52e45f50e00462e13c";

const authListeners = new Set<() => void>();

function notifyAuthChange() {
  for (const listener of authListeners) {
    listener();
  }
}

export function onAdminAuthChange(listener: () => void) {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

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
  return `${base}/api/cms.php?${query}`;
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
          link: "/historia",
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
          id: "00000000-0000-4000-8000-000000000103",
          title: "Oferta de temporada",
          label: "SÚMATE A UNIENDO BARRIOS",
          body: "Promociones especiales para familias y grupos en nuestros talleres comunitarios. ¡Cupos limitados!",
          link: "/contacto",
          emoji: "🎁",
          image: SITE_CONFIG.defaultBanner,
          sort_order: 1,
          active: true,
          starts_at: null,
          ends_at: null,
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
          body: "Nos reunimos en comunidad para reconocer nuestra historia y compartir la identidad que nos une en Paipote.\n\nLa iniciativa cuenta con el auspicio de **Kinross** y la participación de las agrupaciones comunitarias de Paipote.",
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
      entrepreneurs: [],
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
    storage.removeItem(LEGACY_STORE_KEY);
    const raw = storage.getItem(LOCAL_STORE_KEY);
    if (!raw) return createSeedStore();
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    const seed = createSeedStore();
    return {
      content: {
        banners: parsed.content?.banners ?? seed.content.banners,
        news: parsed.content?.news ?? seed.content.news,
        entrepreneurs: parsed.content?.entrepreneurs ?? seed.content.entrepreneurs,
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
    // Ignore quota errors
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
  writeLocalStore({
    content: {
      banners: Array.isArray(parsed.content.banners) ? parsed.content.banners : seed.content.banners,
      news: Array.isArray(parsed.content.news) ? parsed.content.news : seed.content.news,
      entrepreneurs: Array.isArray(parsed.content.entrepreneurs)
        ? parsed.content.entrepreneurs
        : seed.content.entrepreneurs,
      collaborators: Array.isArray(parsed.content.collaborators)
        ? parsed.content.collaborators
        : seed.content.collaborators,
    },
    messages: Array.isArray(parsed.messages) ? parsed.messages : [],
  });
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
    // Ignore storage errors
  }
}

function getLocalAdminSession(): { mode: "local"; exp: number } | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { mode?: string; exp?: number };
    if (parsed.mode === "local" && typeof parsed.exp === "number" && parsed.exp > Date.now()) {
      return { mode: "local", exp: parsed.exp };
    }
    storage.removeItem(LOCAL_SESSION_KEY);
    return null;
  } catch {
    return null;
  }
}

export async function hasActiveAdminSession(): Promise<{ mode: AdminMode } | null> {
  const api = await fetchApiJson<{ ok: boolean; authenticated?: boolean }>(
    "action=admin_session",
    { method: "GET" },
  );
  if (api.available) {
    return api.data.authenticated ? { mode: "server-sql" } : null;
  }
  const local = getLocalAdminSession();
  return local ? { mode: "local" } : null;
}

export async function loginAdmin(
  username: string,
  password: string,
): Promise<{ ok: true; mode: AdminMode } | { ok: false; message: string }> {
  const genericError = {
    ok: false as const,
    message: "No pudimos iniciar sesión. Revisa tus datos e inténtalo nuevamente.",
  };

  const trimmedUser = username.trim();
  if (!trimmedUser || !password) return genericError;

  const api = await fetchApiJson<{ ok: boolean; message?: string }>("action=admin_login", {
    method: "POST",
    body: JSON.stringify({ username: trimmedUser, password }),
  });

  if (api.available) {
    if (api.data.ok) {
      notifyAuthChange();
      return { ok: true, mode: "server-sql" };
    }
    return { ok: false, message: api.data.message || genericError.message };
  }

  // Fallback local para entorno de desarrollo / pruebas unitarias sin PHP
  if (readFailedAttempts().length >= LOGIN_MAX_ATTEMPTS) {
    return {
      ok: false,
      message: "Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.",
    };
  }

  const [userHash, passHash] = await Promise.all([sha256Hex(trimmedUser), sha256Hex(password)]);
  if (userHash === FIXED_USER_HASH && passHash === FIXED_PASS_HASH) {
    const storage = getStorage();
    storage?.removeItem(LOGIN_ATTEMPTS_KEY);
    storage?.setItem(
      LOCAL_SESSION_KEY,
      JSON.stringify({ mode: "local", exp: Date.now() + SESSION_TTL_MS }),
    );
    notifyAuthChange();
    return { ok: true, mode: "local" };
  }

  recordFailedAttempt();
  return genericError;
}

export async function logoutAdmin(): Promise<void> {
  getStorage()?.removeItem(LOCAL_SESSION_KEY);
  await fetchApiJson("action=admin_logout", { method: "POST" });
  notifyAuthChange();
}

function filterPublishedLocal(store: LocalStore): PublicContent {
  const now = new Date().toISOString();
  const nowMs = Date.parse(now);
  const sort = (arr: ContentRecord[]) =>
    [...arr].sort(
      (a, b) => a.sort_order - b.sort_order || Date.parse(b.publish_at) - Date.parse(a.publish_at),
    );

  return {
    banners: sort(store.content.banners.filter((b) => bannerIsActive(b, now))),
    news: sort(
      store.content.news.filter((r) => r.status === "published" && Date.parse(r.publish_at) <= nowMs),
    ),
    entrepreneurs: sort(
      store.content.entrepreneurs.filter(
        (r) => r.status === "published" && Date.parse(r.publish_at) <= nowMs,
      ),
    ),
    collaborators: sort(
      store.content.collaborators.filter(
        (r) => r.status === "published" && Date.parse(r.publish_at) <= nowMs,
      ),
    ),
  };
}

export async function fetchPublicContent(): Promise<PublicContent> {
  const api = await fetchApiJson<{ ok: boolean; content?: PublicContent }>("action=public", {
    method: "GET",
  });
  if (api.available && api.data.ok && api.data.content) {
    return api.data.content;
  }
  return filterPublishedLocal(readLocalStore());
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
  if (parsed.data.trap) return { ok: true };

  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=contact", {
    method: "POST",
    body: JSON.stringify(parsed.data),
  });
  if (api.available) {
    return api.data.ok
      ? { ok: true }
      : { ok: false, error: api.data.error ?? "No pudimos enviar el mensaje." };
  }

  const { trap: _trap, ...fields } = parsed.data;
  const store = readLocalStore();
  store.messages = [
    { id: crypto.randomUUID(), ...fields, created_at: new Date().toISOString() },
    ...store.messages,
  ];
  writeLocalStore(store);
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
  const api = await fetchApiJson<{
    ok: boolean;
    content?: PublicContent;
    messages?: ContactSubmission[];
    error?: string;
  }>("action=admin_data", { method: "GET" });

  if (api.available) {
    if (!api.data.ok || !api.data.content) {
      throw new Error(api.data.error ?? "Acceso restringido.");
    }
    return {
      mode: "server-sql",
      content: api.data.content,
      messages: api.data.messages ?? [],
      signedUrls: {},
    };
  }

  const local = getLocalAdminSession();
  if (!local) throw new Error("Acceso restringido.");
  const store = readLocalStore();
  const sort = (arr: ContentRecord[]) =>
    [...arr].sort(
      (a, b) => a.sort_order - b.sort_order || Date.parse(b.created_at) - Date.parse(a.created_at),
    );
  return {
    mode: "local",
    content: {
      banners: sort(store.content.banners),
      news: sort(store.content.news),
      entrepreneurs: sort(store.content.entrepreneurs),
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
  const parsed = recordSchema.parse(input.record);
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=admin_save", {
    method: "POST",
    body: JSON.stringify({ table: input.table, id: input.id, record: parsed }),
  });

  if (api.available) {
    if (!api.data.ok) {
      throw new Error(api.data.error ?? "No pudimos guardar el registro en el servidor.");
    }
    return { ok: true };
  }

  const store = readLocalStore();
  const list = store.content[input.table];
  if (input.id) {
    store.content[input.table] = list.map((item) =>
      item.id === input.id ? ({ ...item, ...parsed } as ContentRecord) : item,
    );
  } else {
    store.content[input.table] = [
      {
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        ...(parsed as Omit<ContentRecord, "id" | "created_at">),
      },
      ...list,
    ];
  }
  writeLocalStore(store);
  return { ok: true };
}

export async function reorderAdminRecords(input: {
  table: ContentTable;
  items: { id: string; sort_order: number }[];
}): Promise<{ ok: true }> {
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=admin_reorder", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (api.available) {
    if (!api.data.ok) throw new Error(api.data.error ?? "No pudimos actualizar el orden.");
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
  const api = await fetchApiJson<{ ok: boolean; error?: string }>("action=admin_delete", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (api.available) {
    if (!api.data.ok) throw new Error(api.data.error ?? "No pudimos eliminar.");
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
  const form = new FormData();
  form.append("table", input.table);
  form.append("file", input.blob, input.fileName);

  const api = await fetchApiJson<{
    ok: boolean;
    path?: string;
    previewUrl?: string;
    error?: string;
  }>("action=admin_upload", {
    method: "POST",
    body: form,
  });

  if (api.available) {
    if (!api.data.ok || !api.data.path) {
      throw new Error(api.data.error ?? "No pudimos subir la imagen al servidor.");
    }
    return { path: api.data.path, previewUrl: api.data.previewUrl ?? api.data.path };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No pudimos leer la imagen."));
    reader.readAsDataURL(input.blob);
  });
  return { path: dataUrl, previewUrl: dataUrl };
}

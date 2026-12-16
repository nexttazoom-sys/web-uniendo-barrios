import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  tables,
  contactSchema,
  type ContactSubmission,
  type ContentRecord,
  type PublicContent,
} from "./community";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;
const failedLoginLog = new Map<string, number[]>();

async function getLoginAttemptKey(username: string) {
  let ip = "unknown";
  try {
    const { getRequest } = await import("@tanstack/react-start/server");
    const req = getRequest();
    ip =
      req?.headers.get("cf-connecting-ip") ??
      req?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown";
  } catch {
    // Fallback if request context unavailable
  }
  return `${ip}:${username.toLowerCase()}`;
}

function isRateLimited(key: string) {
  const now = Date.now();
  const recent = (failedLoginLog.get(key) ?? []).filter((t) => now - t < LOGIN_WINDOW_MS);
  if (recent.length > 0) {
    failedLoginLog.set(key, recent);
  } else {
    failedLoginLog.delete(key);
  }
  return recent.length >= LOGIN_MAX_ATTEMPTS;
}

function recordFailedLogin(key: string) {
  const now = Date.now();
  const recent = (failedLoginLog.get(key) ?? []).filter((t) => now - t < LOGIN_WINDOW_MS);
  recent.push(now);
  failedLoginLog.set(key, recent);
}

function isExternalOrAssetUrl(path: string) {
  return path.startsWith("/__l5e/") || path.startsWith("http://") || path.startsWith("https://");
}

export const getPublicContent = createServerFn({ method: "GET" }).handler(async () => {
  const { publicClient } = await import("./community.server");
  const db = publicClient();
  const result = {} as PublicContent;

  for (const table of tables) {
    const { data, error } = await db
      .from(table)
      .select("*")
      .order("sort_order")
      .order("publish_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("No pudimos cargar los contenidos.");
    result[table] = (data ?? []) as ContentRecord[];
  }

  if (process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (const table of tables) {
      for (const row of result[table]) {
        if (row.image && !isExternalOrAssetUrl(row.image)) {
          const { data } = await supabaseAdmin.storage
            .from("community-media")
            .createSignedUrl(row.image, 3600);
          row.image = data?.signedUrl ?? "";
        }
        if (row.gallery?.length) {
          const signedGallery = await Promise.all(
            row.gallery.map(async (path) => {
              if (!path || isExternalOrAssetUrl(path)) return path;
              const { data } = await supabaseAdmin.storage
                .from("community-media")
                .createSignedUrl(path, 3600);
              return data?.signedUrl ?? "";
            }),
          );
          row.gallery = signedGallery.filter(Boolean);
        }
      }
    }
  }

  return result;
});

export const submitContact = createServerFn({ method: "POST" })
  .validator(contactSchema)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { trap, ...fields } = data;
    if (trap) {
      return { ok: true };
    }
    const id = crypto.randomUUID();
    const { error } = await supabaseAdmin.from("contact_submissions").insert({ id, ...fields });
    if (error) return { ok: false };

    if (process.env["LOVABLE_API_KEY"]) {
      try {
        const { notifyOwner } = await import("@lovable.dev/email-js");
        await notifyOwner(
          {
            subject: "Nuevo mensaje · Uniendo Barrios",
            text: `Nombre: ${fields.name}\nCorreo: ${fields.email}\nMotivo: ${fields.reason}\n\n${fields.message}`,
            replyTo: fields.email,
          },
          { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `contact-${id}` },
        );
      } catch (err) {
        console.error("[contact] Error al enviar notificación por correo:", err);
      }
    }

    return { ok: true };
  });

export const adminLogin = createServerFn({ method: "POST" })
  .validator(
    z.object({
      username: z.string().trim().min(1).max(100),
      password: z.string().min(1).max(200),
    }),
  )
  .handler(async ({ data }) => {
    const attemptKey = await getLoginAttemptKey(data.username);
    if (isRateLimited(attemptKey)) {
      return {
        ok: false as const,
        message: "Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.",
      };
    }

    const fail = () => {
      recordFailedLogin(attemptKey);
      return {
        ok: false as const,
        message: "No pudimos iniciar sesión. Revisa tus datos e inténtalo nuevamente.",
      };
    };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { publicClient } = await import("./community.server");

    let { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("username", data.username)
      .maybeSingle();

    if (
      !profile &&
      process.env["ADMIN_USERNAME"] === data.username &&
      process.env["ADMIN_PASSWORD"]
    ) {
      const supplied = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(data.password),
      );
      const expected = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(process.env["ADMIN_PASSWORD"]),
      );
      const a = new Uint8Array(supplied);
      const b = new Uint8Array(expected);
      let diff = 0;
      for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
      if (diff !== 0) return fail();

      const email = `${data.username.toLowerCase().replace(/[^a-z0-9_]/g, "")}@admin.uniendobarrios.cl`;
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: process.env["ADMIN_PASSWORD"],
        email_confirm: true,
      });
      if (error || !created.user) return fail();

      const id = created.user.id;
      const p = await supabaseAdmin.from("profiles").insert({ id, username: data.username });
      const r = await supabaseAdmin.from("user_roles").insert({ user_id: id, role: "admin" });
      if (p.error || r.error) return fail();
      profile = { id };
    }

    if (!profile) return fail();

    const { data: user } = await supabaseAdmin.auth.admin.getUserById(profile.id);
    if (!user.user?.email) return fail();

    const { data: auth, error } = await publicClient().auth.signInWithPassword({
      email: user.user.email,
      password: data.password,
    });
    if (error || !auth.session) return fail();

    const { data: role } = await supabaseAdmin
      .from("user_roles")
      .select("id")
      .eq("user_id", profile.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!role) return fail();

    failedLoginLog.delete(attemptKey);

    return {
      ok: true as const,
      access_token: auth.session.access_token,
      refresh_token: auth.session.refresh_token,
    };
  });

export const getAdminContent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Acceso restringido.");

    const result = {} as PublicContent;
    const pathsToSign = new Set<string>();

    for (const table of tables) {
      const { data, error } = await context.supabase
        .from(table)
        .select("*")
        .order("sort_order")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error("No pudimos cargar el panel.");
      const rows = (data ?? []) as ContentRecord[];
      result[table] = rows;
      for (const row of rows) {
        if (row.image && !isExternalOrAssetUrl(row.image)) {
          pathsToSign.add(row.image);
        }
        for (const p of row.gallery ?? []) {
          if (p && !isExternalOrAssetUrl(p)) {
            pathsToSign.add(p);
          }
        }
      }
    }

    const signedUrls: Record<string, string> = {};
    if (pathsToSign.size > 0) {
      await Promise.all(
        Array.from(pathsToSign).map(async (path) => {
          const { data } = await context.supabase.storage
            .from("community-media")
            .createSignedUrl(path, 3600);
          if (data?.signedUrl) {
            signedUrls[path] = data.signedUrl;
          }
        }),
      );
    }

    const { data: messages } = await context.supabase
      .from("contact_submissions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    return {
      content: result,
      messages: (messages ?? []) as ContactSubmission[],
      signedUrls,
    };
  });

const imagePath = z
  .string()
  .max(2000)
  .refine((v) => !v || v.startsWith("/__l5e/assets-v1/") || /^[a-zA-Z0-9_./-]+$/.test(v));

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
  image: imagePath.default(""),
  gallery: z.array(imagePath).max(10).optional(),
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

export const saveContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({
      table: z.enum(tables),
      id: z.uuid().optional(),
      record: recordSchema,
    }),
  )
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Acceso restringido.");

    const fields: Record<string, string[]> = {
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
      Object.entries(data.record).filter(([key]) => fields[data.table]?.includes(key)),
    );

    if (data.table === "events" && (!data.record.event_date || !data.record.slug)) {
      throw new Error("Completa la fecha y el enlace.");
    }
    if (data.table === "news" && !data.record.slug) {
      throw new Error("Completa el enlace.");
    }

    const result = data.id
      ? await context.supabase
          .from(data.table)
          .update(row as never)
          .eq("id", data.id)
      : await context.supabase.from(data.table).insert(row as never);

    if (result.error) {
      throw new Error("No pudimos guardar. Revisa los campos y el enlace único.");
    }
    return { ok: true };
  });

export const reorderContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({
      table: z.enum(tables),
      items: z
        .array(z.object({ id: z.uuid(), sort_order: z.number().int().min(0).max(9999) }))
        .min(1)
        .max(100),
    }),
  )
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Acceso restringido.");

    for (const item of data.items) {
      const { error } = await context.supabase
        .from(data.table)
        .update({ sort_order: item.sort_order } as never)
        .eq("id", item.id);
      if (error) throw new Error("No pudimos actualizar el orden.");
    }
    return { ok: true };
  });

export const deleteContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    z.object({
      table: z.enum([...tables, "contact_submissions"]),
      id: z.uuid(),
    }),
  )
  .handler(async ({ context, data }) => {
    const { data: allowed } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!allowed) throw new Error("Acceso restringido.");

    const { error } = await context.supabase.from(data.table).delete().eq("id", data.id);
    if (error) throw new Error("No pudimos eliminar.");
    return { ok: true };
  });

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;
const failedAttempts = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (failedAttempts.get(key) ?? []).filter((t) => now - t < LOGIN_WINDOW_MS);
  if (recent.length > 0) failedAttempts.set(key, recent);
  else failedAttempts.delete(key);
  return recent.length >= LOGIN_MAX_ATTEMPTS;
}

function recordFailure(key: string): void {
  const now = Date.now();
  const recent = (failedAttempts.get(key) ?? []).filter((t) => now - t < LOGIN_WINDOW_MS);
  recent.push(now);
  failedAttempts.set(key, recent);
}

async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const hashA = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(a)));
  const hashB = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(b)));
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) {
    diff |= (hashA[i] ?? 0) ^ (hashB[i] ?? 0);
  }
  return diff === 0;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ ok: false, message: "Método no permitido." }, 405);
  }

  const genericError = {
    ok: false,
    message: "No pudimos iniciar sesión. Revisa tus datos e inténtalo nuevamente.",
  };

  try {
    const payload = await req.json();
    const username = typeof payload?.username === "string" ? payload.username.trim() : "";
    const password = typeof payload?.password === "string" ? payload.password : "";

    if (!username || !password || username.length > 100 || password.length > 200) {
      return jsonResponse(genericError, 400);
    }

    const ip =
      req.headers.get("cf-connecting-ip") ??
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown";
    const attemptKey = `${ip}:${username.toLowerCase()}`;

    if (isRateLimited(attemptKey)) {
      return jsonResponse(
        {
          ok: false,
          message: "Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.",
        },
        429,
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey =
      Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      console.error("[admin-login] Missing Supabase environment variables");
      return jsonResponse(genericError, 500);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const publicClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let { data: profile } = await adminClient
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    const envUsername = Deno.env.get("ADMIN_USERNAME");
    const envPassword = Deno.env.get("ADMIN_PASSWORD");

    if (!profile && envUsername && envPassword && username === envUsername) {
      const validPassword = await constantTimeEqual(password, envPassword);
      if (!validPassword) {
        recordFailure(attemptKey);
        return jsonResponse(genericError, 401);
      }

      const internalEmail = `${username.toLowerCase().replace(/[^a-z0-9_]/g, "")}@admin.uniendobarrios.cl`;
      const { data: created, error: createError } = await adminClient.auth.admin.createUser({
        email: internalEmail,
        password: envPassword,
        email_confirm: true,
      });
      if (createError || !created.user) {
        recordFailure(attemptKey);
        return jsonResponse(genericError, 401);
      }

      const id = created.user.id;
      const p = await adminClient.from("profiles").insert({ id, username });
      const r = await adminClient.from("user_roles").insert({ user_id: id, role: "admin" });
      if (p.error || r.error) {
        recordFailure(attemptKey);
        return jsonResponse(genericError, 401);
      }
      profile = { id };
    }

    if (!profile) {
      recordFailure(attemptKey);
      return jsonResponse(genericError, 401);
    }

    const { data: userLookup } = await adminClient.auth.admin.getUserById(profile.id);
    const email = userLookup.user?.email;
    if (!email) {
      recordFailure(attemptKey);
      return jsonResponse(genericError, 401);
    }

    const { data: authData, error: signInError } = await publicClient.auth.signInWithPassword({
      email,
      password,
    });
    if (signInError || !authData.session) {
      recordFailure(attemptKey);
      return jsonResponse(genericError, 401);
    }

    const { data: role } = await adminClient
      .from("user_roles")
      .select("id")
      .eq("user_id", profile.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!role) {
      recordFailure(attemptKey);
      return jsonResponse(genericError, 403);
    }

    failedAttempts.delete(attemptKey);

    return jsonResponse({
      ok: true,
      access_token: authData.session.access_token,
      refresh_token: authData.session.refresh_token,
    });
  } catch (err) {
    console.error("[admin-login] Unexpected error:", err);
    return jsonResponse(genericError, 500);
  }
});

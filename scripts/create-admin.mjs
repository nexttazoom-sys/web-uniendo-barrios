#!/usr/bin/env node
/**
 * Script de un solo uso para crear el administrador en tu proyecto propio de Supabase.
 *
 * Uso (Linux/macOS):
 *   SUPABASE_URL="https://TU-PROYECTO.supabase.co" \
 *   SUPABASE_SERVICE_ROLE_KEY="tu-service-role-key" \
 *   ADMIN_USERNAME="tu_usuario" \
 *   ADMIN_PASSWORD="tu_password_segura" \
 *   npm run create-admin
 *
 * Uso (Windows PowerShell):
 *   $env:SUPABASE_URL="https://TU-PROYECTO.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="tu-service-role-key"
 *   $env:ADMIN_USERNAME="tu_usuario"
 *   $env:ADMIN_PASSWORD="tu_password_segura"
 *   npm run create-admin
 */

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const username = process.env.ADMIN_USERNAME?.trim();
const password = process.env.ADMIN_PASSWORD;
const internalEmail =
  process.env.ADMIN_EMAIL?.trim() ||
  `${(username || "admin").toLowerCase().replace(/[^a-z0-9_]/g, "")}@admin.uniendobarrios.cl`;

if (!supabaseUrl || !serviceRoleKey || !username || !password) {
  console.error(
    "Faltan variables de entorno requeridas: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_USERNAME y ADMIN_PASSWORD.",
  );
  process.exit(1);
}

if (password.length < 10) {
  console.error("La contraseña debe tener al menos 10 caracteres.");
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  console.log(`Creando/verificando administrador "${username}" (${internalEmail})...`);

  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();

  let userId = existingProfile?.id;

  if (!userId) {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: internalEmail,
      password,
      email_confirm: true,
    });
    if (createErr || !created.user) {
      throw new Error(`No se pudo crear el usuario en Auth: ${createErr?.message ?? "error"}`);
    }
    userId = created.user.id;
  } else {
    const { error: updateErr } = await admin.auth.admin.updateUserById(userId, { password });
    if (updateErr) {
      throw new Error(`No se pudo actualizar la contraseña: ${updateErr.message}`);
    }
    console.log("El perfil ya existía; se actualizó su contraseña.");
  }

  const { error: profileErr } = await admin
    .from("profiles")
    .upsert({ id: userId, username }, { onConflict: "id" });
  if (profileErr) throw new Error(`Error al guardar perfil: ${profileErr.message}`);

  const { error: roleErr } = await admin
    .from("user_roles")
    .upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });
  if (roleErr) throw new Error(`Error al asignar rol admin: ${roleErr.message}`);

  console.log("¡Listo! Administrador creado correctamente con rol 'admin'.");
  console.log(
    "Recomendación de seguridad: cambia la contraseña después del primer ingreso y limpia las variables de entorno de tu terminal.",
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

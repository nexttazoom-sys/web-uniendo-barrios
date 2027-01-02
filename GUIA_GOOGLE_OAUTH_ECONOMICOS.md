# Guía rápida: Activar Login con Gmail (Google OAuth) para Los Económicos

Esta guía explica paso a paso cómo conectar **Google Cloud Console** con **Supabase Auth** para que cualquier vecino o emprendedor de Estación Paipote, Copiapó y Tierra Amarilla pueda ingresar en 1 clic con su cuenta Gmail y publicar avisos en `https://uniendobarrios.cl/economicos`.

---

## Paso 1: Ejecutar la migración SQL en Supabase

1. Abre tu proyecto en [supabase.com/dashboard](https://supabase.com/dashboard).
2. Ve a **SQL Editor → New query**.
3. Si es un proyecto nuevo, ejecuta primero `001_schema_rls.sql`, `002_storage_community_media.sql`, `003_seed_example.sql` y `004_entrepreneurs.sql` desde `deploy/supabase/migrations/`.
4. Ejecuta completo el archivo **`deploy/supabase/migrations/005_economicos.sql`**.
   - Crea/actualiza `public.profiles` (con trigger automático para Gmail y roles `usuario` / `admin`), `public.economic_categories` (con las 8 categorías iniciales), `public.economic_ads`, `public.economic_ad_reports`, el bucket público `economicos` y todas las políticas RLS.

---

## Paso 2: Crear Client ID y Client Secret en Google Cloud Console

1. Entra a [console.cloud.google.com](https://console.cloud.google.com/) e inicia sesión con la cuenta de Google de la agrupación.
2. Crea un proyecto (por ejemplo **`Uniendo Barrios Paipote`**) o selecciona uno existente.
3. En el menú lateral ve a **APIs y servicios → Pantalla de consentimiento de OAuth (OAuth consent screen)**:
   - Elige **Externo (External)**.
   - Completa nombre de la app (`Uniendo Barrios – Paipote`), correo de soporte (`contacto@uniendobarrios.cl`) y dominio autorizado (`uniendobarrios.cl`).
   - Guarda y publica la pantalla de consentimiento.
4. En el menú lateral ve a **APIs y servicios → Credenciales (Credentials) → + Crear credenciales → ID de cliente de OAuth**:
   - **Tipo de aplicación:** `Aplicación web` *(Web application)*.
   - **Nombre:** `Los Económicos Uniendo Barrios`.
   - **Orígenes de JavaScript autorizados:**
     - `https://uniendobarrios.cl`
     - *(Opcional para pruebas locales)* `http://localhost:5173`
   - **URI de redireccionamiento autorizados (MUY IMPORTANTE):**
     - `https://<TU-PROJECT-REF>.supabase.co/auth/v1/callback`
     *(Copia el valor exacto desde Supabase en el Paso 3 para evitar errores de tipeo).*
5. Presiona **Crear**. Google te mostrará:
   - **ID de cliente (Client ID)**
   - **Secreto del cliente (Client Secret)**

---

## Paso 3: Pegar Client ID y Client Secret en Supabase Auth

1. En tu proyecto de Supabase, ve al menú lateral **Authentication → Sign In / Providers** *(o **Authentication → Providers**)*.
2. Busca **Google** y haz clic para abrirlo.
3. Activa el interruptor **Enable Sign in with Google**.
4. Pega:
   - **Client ID (for OAuth)** → el **ID de cliente** obtenido en Google Cloud Console.
   - **Client Secret (for OAuth)** → el **Secreto del cliente** obtenido en Google Cloud Console.
5. Copia la **Callback URL** que te muestra Supabase ahí mismo (`https://<TU-PROJECT-REF>.supabase.co/auth/v1/callback`) y verifica que sea idéntica a la del Paso 2.
6. Presiona **Save**.

---

## Paso 4: Configurar las URLs de retorno en Supabase

1. En Supabase ve a **Authentication → URL Configuration**:
   - **Site URL:** `https://uniendobarrios.cl`
   - **Redirect URLs:** agrega:
     - `https://uniendobarrios.cl/economicos`
     - `https://uniendobarrios.cl/**`
     - *(Opcional local)* `http://localhost:5173/economicos`
2. Guarda los cambios.

---

## Paso 5: Asignar rol `admin` a tu cuenta de administrador

Una vez que ingreses por primera vez con tu correo Gmail en `https://uniendobarrios.cl/economicos`, puedes darte rol `admin` ejecutando en **SQL Editor**:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'tu-correo@gmail.com';
```

*(Además, cualquier usuario que ya tenga rol `admin` en `public.user_roles` del panel `/admin` obtiene automáticamente permisos de moderación en Los Económicos).*

---

## Paso 6: Conectar tu frontend (`.env`) y desplegar

1. En tu archivo local `.env` (ignorado por Git), completa:
   ```env
   VITE_SUPABASE_URL=https://<TU-PROJECT-REF>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=tu_clave_anon_o_publishable
   ```
2. Ejecuta:
   ```bash
   npm run deploy
   ```
3. Abre `https://uniendobarrios.cl/economicos`, haz clic en **Publicar Aviso Gratis** y prueba iniciar sesión con tu cuenta Gmail.

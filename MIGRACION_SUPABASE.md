# Guía de Backend Independiente y Migración de Supabase

El sitio web funciona en **modo híbrido**:
1. **Sin base de datos (out-of-the-box):** si no configuras `.env`, el sitio usa los contenidos iniciales y el panel `/admin` permite entrar con el usuario y contraseña fijos guardando cambios en el navegador (con opción de exportar/importar respaldo JSON).
2. **Con Supabase propio (recomendado para producción):** todos los visitantes ven al instante las noticias, eventos, banners, videos, colaboradores y los mensajes de contacto quedan guardados en PostgreSQL con seguridad RLS.

---

## Ruta A: Configurar tu propio proyecto en Supabase (Recomendado)

### Paso 1: Crear el proyecto en Supabase
1. Crea una cuenta gratuita en [supabase.com](https://supabase.com).
2. Crea un nuevo proyecto (región sugerida: **South America – São Paulo `sa-east-1`** para menor latencia desde Chile).
3. Guarda en un lugar seguro:
   - **Project URL** (`https://xxxxx.supabase.co`) → `VITE_SUPABASE_URL`
   - **Publishable / Anon Key** (Settings → API) → `VITE_SUPABASE_PUBLISHABLE_KEY`
   - **Service Role Key** (Settings → API) → **SOLO para el script local `create-admin`, NUNCA en el frontend ni en Git.**

### Paso 2: Aplicar las migraciones SQL
Abre **SQL Editor** en el panel de Supabase y ejecuta estos 3 archivos en orden exacto (están en `deploy/supabase/migrations/`):

1. [`deploy/supabase/migrations/001_schema_rls.sql`](./deploy/supabase/migrations/001_schema_rls.sql)
   - Crea las tablas: `banners`, `events`, `news`, `videos`, `collaborators`, `contact_submissions`, `profiles`, `user_roles`.
   - Crea la función `public.has_role(_user_id, _role)`, los índices y **todas las políticas RLS** (lectura pública solo de contenido publicado y vigente; inserción pública validada en `contact_submissions`; escritura/edición/borrado exclusivo para `admin`).
2. [`deploy/supabase/migrations/002_storage_community_media.sql`](./deploy/supabase/migrations/002_storage_community_media.sql)
   - Crea el bucket `community-media` (máx. 10 MB, JPG/PNG/WebP/GIF/SVG) con lectura pública y escritura restringida exclusivamente a administradores.
3. [`deploy/supabase/migrations/003_seed_example.sql`](./deploy/supabase/migrations/003_seed_example.sql)
   - Inserta los datos iniciales de ejemplo (banners de portada, evento "Rescatando la memoria de Paipote", noticia inicial y colaboradores Kalambrester United F.C. y Kinross).

### Paso 3: Desplegar la Edge Function de login (`admin-login`)
Esta función resuelve `usuario → correo interno` en el servidor, valida el rol `admin` y limita los intentos fallidos (5 intentos / 15 minutos):

1. Instala el CLI de Supabase:
   ```bash
   npm install -g supabase
   ```
2. Actualiza `project_id` en [`supabase/config.toml`](./supabase/config.toml) con el ID de tu nuevo proyecto.
3. Vincula y despliega la función:
   ```bash
   supabase login
   supabase link --project-ref TU_PROJECT_ID
   supabase functions deploy admin-login --no-verify-jwt
   ```

### Paso 4: Crear la cuenta de administrador (script de un solo uso)
El proyecto incluye [`scripts/create-admin.mjs`](./scripts/create-admin.mjs) para crear el usuario administrador en Supabase Auth (con contraseña cifrada) y registrar su `profile` y rol `admin` sin escribir credenciales en el código.

En Windows PowerShell:
```powershell
$env:SUPABASE_URL="https://TU-PROYECTO.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="tu-service-role-key-secreta"
$env:ADMIN_USERNAME="TU_USUARIO"
$env:ADMIN_PASSWORD="TU_CONTRASENA_SEGURA"
npm run create-admin
```

En Linux / macOS:
```bash
SUPABASE_URL="https://TU-PROYECTO.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="tu-service-role-key-secreta" \
ADMIN_USERNAME="TU_USUARIO" \
ADMIN_PASSWORD="TU_CONTRASENA_SEGURA" \
npm run create-admin
```

> **Recomendación de seguridad:** cambia la contraseña del administrador después del primer ingreso (desde Supabase → Authentication → Users) y cierra la terminal para no dejar `SUPABASE_SERVICE_ROLE_KEY` en memoria.

### Paso 5: Conectar el frontend y compilar
1. Edita `.env` (nunca lo subas a Git):
   ```env
   VITE_BASE_PATH=/
   VITE_WHATSAPP_NUMBER=56951409184
   VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=tu-publishable-o-anon-key
   ```
2. Compila nuevamente:
   ```bash
   npm run build
   ```
3. Sube la nueva carpeta `dist/` a tu hosting (ver [DEPLOY.md](./DEPLOY.md)). Al iniciar sesión en `/admin/login`, verás en la barra lateral el indicador **"Supabase conectado"**.

### Paso 6: Migrar datos e imágenes desde una instancia anterior (si aplica)
- **Datos:** exporta tus tablas desde el antiguo SQL Editor o Table Editor en formato CSV/JSON e impórtalas en el nuevo proyecto (en orden: `banners`, `events`, `news`, `videos`, `collaborators`, `contact_submissions`).
- **Imágenes:** descarga las carpetas del bucket antiguo `community-media` y súbelas respetando las mismas rutas (`banners/`, `events/`, `news/`, `videos/`, `collaborators/`) en el nuevo bucket `community-media`.

---

## Seguridad en Git y rotación de claves

- `.env` ya fue eliminado del seguimiento de Git y agregado a `.gitignore`.
- La auditoría del historial de Git confirmó que **nunca se subieron claves `service_role`, contraseñas ni `LOVABLE_API_KEY`**. Solo existió una clave pública (`publishable`) de la instancia anterior.
- Al migrar a tu proyecto Supabase propio, esa clave antigua queda obsoleta. Si alguna vez se filtrara una `service_role` key en el futuro:
  1. Entra a Supabase → **Settings → API → Roll / Regenerate Service Role Key**.
  2. Actualiza las variables en tu servidor/CI y limpia el historial con `git filter-repo` si corresponde.

---

## Ruta B: Alternativa autohospedada sin Supabase (solo documentación)

Si tu hosting no permite servicios externos y prefieres una API propia en **Node.js + PostgreSQL** (VPS) o **PHP + MySQL** (cPanel compartido), toda la capa de datos del frontend está aislada en **un solo archivo**: [`src/lib/cms.ts`](./src/lib/cms.ts).

### 1. Endpoints REST mínimos que debe exponer tu API
| Método | Ruta | Acceso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/content` | Público | Devuelve `{ banners, events, news, videos, collaborators }` filtrando solo `status = 'published'` y fechas vigentes. |
| `POST` | `/api/contact` | Público | Valida `name`, `email`, `reason`, `message` (y honeypot `trap`) e inserta en `contact_submissions`. |
| `POST` | `/api/admin/login` | Público (con rate limit 5/15m) | Verifica usuario y hash `bcrypt`/`argon2` de contraseña y entrega cookie `HttpOnly; Secure; SameSite=Strict` con JWT. |
| `POST` | `/api/admin/logout` | Admin | Revoca/borra la cookie de sesión. |
| `GET` | `/api/admin/data` | Admin | Devuelve todos los registros (incluyendo borradores y programados) + `contact_submissions`. |
| `POST` / `PUT` | `/api/admin/:table` | Admin | Crea o actualiza registros en `banners`, `events`, `news`, `videos` o `collaborators`. |
| `PATCH` | `/api/admin/:table/reorder` | Admin | Actualiza `sort_order` en lote. |
| `DELETE` | `/api/admin/:table/:id` | Admin | Elimina un registro o mensaje. |
| `POST` | `/api/admin/upload` | Admin | Recibe `multipart/form-data`, valida MIME/tamaño, guarda en `/uploads/` (o S3/R2) y devuelve `{ path, previewUrl }`. |

### 2. Qué cambiar en el frontend
1. En `.env`, reemplaza las variables de Supabase por `VITE_API_URL=https://uniendobarrios.cl/api`.
2. En [`src/lib/cms.ts`](./src/lib/cms.ts), sustituye las llamadas a `getSupabaseClient()` por `fetch(\`${import.meta.env["VITE_API_URL"]}/...\`, { credentials: "include" })`.
3. Elimina `@supabase/supabase-js` de `package.json` y vuelve a ejecutar `npm run build`.
4. En `.htaccess` / `nginx.conf`, añade la excepción para no reescribir `/api/` ni `/uploads/` hacia `index.html`.

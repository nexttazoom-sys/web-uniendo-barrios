# Guía rápida: Activar Login con Gmail (Google OAuth) directo en tu servidor (sin Supabase)

Tu sitio **`https://uniendobarrios.cl`** ya cuenta con su propia **base de datos SQL en el servidor** (`api/data/uniendobarrios.sqlite`, con soporte opcional para MySQL en `api/db-config.php`), almacenamiento de fotografías en `/uploads/` y autenticación Google OAuth 2.0 directa en PHP (`api/auth-google.php` y `api/auth-google-callback.php`).

---

## Paso 1: Crear Client ID y Client Secret en Google Cloud Console (gratis)

1. Ingresa a [console.cloud.google.com](https://console.cloud.google.com/) con la cuenta Google de la agrupación.
2. Crea un proyecto nuevo (ej. **`Uniendo Barrios Paipote`**).
3. En **APIs y servicios → Pantalla de consentimiento de OAuth**:
   - Tipo: **Externo (External)**.
   - Nombre de la app: `Uniendo Barrios – Paipote`.
   - Correo de soporte: `contacto@uniendobarrios.cl`.
   - Dominio autorizado: `uniendobarrios.cl`.
   - Guarda y publica la pantalla.
4. En **APIs y servicios → Credenciales → + Crear credenciales → ID de cliente de OAuth**:
   - **Tipo de aplicación:** `Aplicación web` *(Web application)*.
   - **Orígenes de JavaScript autorizados:**
     - `https://uniendobarrios.cl`
   - **URI de redireccionamiento autorizados (exacto):**
     - `https://uniendobarrios.cl/api/auth-google-callback.php`
5. Haz clic en **Crear** y copia:
   - **Client ID** (`...apps.googleusercontent.com`)
   - **Client Secret**

---

## Paso 2: Pegar Client ID y Client Secret en el servidor (`api/google-config.php`)

Crea el archivo `api/google-config.php` en tu hosting (basado en `api/google-config.example.php`, **nunca lo subas a GitHub**):

```php
<?php
return [
    'client_id' => 'PEGA_AQUI_TU_CLIENT_ID.apps.googleusercontent.com',
    'client_secret' => 'PEGA_AQUI_TU_CLIENT_SECRET',
    'redirect_uri' => 'https://uniendobarrios.cl/api/auth-google-callback.php',
];
```

*(Si me pasas el Client ID y Client Secret, puedo subir `api/google-config.php` directo por FTPS a tu servidor en 3 segundos sin guardarlo en GitHub).*

---

## Paso 3: Verificar funcionamiento

1. Abre `https://uniendobarrios.cl/api/health.php` — verás `"database": "sqlite"` y `"google_oauth_configured": true`.
2. Entra a `https://uniendobarrios.cl/economicos` → haz clic en **Publicar Aviso Gratis** → **Continuar con Google (Gmail)**.
3. Al iniciar sesión, el vecino queda registrado automáticamente en la tabla SQL `profiles` con rol `usuario`, puede subir hasta 3 fotografías a `/uploads/economicos/` y gestionar sus avisos desde **Mis Avisos**.
4. Desde `/login` → `/admin` → **Económicos**, el administrador aprueba, rechaza, destaca (`★`) y gestiona las categorías y reportes directamente en la base de datos SQL del servidor.

# Guía de Despliegue — Uniendo Barrios (`uniendobarrios.cl`)

Esta guía explica paso a paso cómo compilar y publicar el sitio web de la **Agrupación Cultural Uniendo Barrios – Paipote** en cualquier hosting externo, sin depender de plataformas externas.

---

## 1. Requisitos previos en tu computador

- **Node.js 20 o superior** (incluye `npm`) — descargar en [nodejs.org](https://nodejs.org)
- Opcional: **Git** o un cliente FTP como **FileZilla** si subirás a cPanel.

---

## 2. Configurar variables de entorno y compilar (`dist/`)

1. Copia el archivo de ejemplo:
   ```bash
   cp .env.example .env
   ```
   *(En Windows PowerShell: `Copy-Item .env.example .env`)*

2. Edita `.env` según tu caso:
   - **Modo autónomo (sin base de datos):** deja `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` vacíos. El sitio cargará con todos los contenidos iniciales y el panel `/admin` funcionará con tu usuario y contraseña fijos guardando cambios localmente (con botón **Exportar / Importar JSON**).
   - **Modo con Supabase propio (recomendado para producción multi-dispositivo):** completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` siguiendo [MIGRACION_SUPABASE.md](./MIGRACION_SUPABASE.md).
   - **Subdirectorio (opcional):** si publicarás en `uniendobarrios.cl/web/` en vez de la raíz, cambia `VITE_BASE_PATH=/web/`. Para la raíz normal deja `VITE_BASE_PATH=/`.

3. Instala dependencias y genera la carpeta de producción `dist/`:
   ```bash
   npm install
   npm run build
   ```
   Si quieres probar localmente la versión compilada antes de subir:
   ```bash
   npm run preview
   ```

4. Al terminar `npm run build`, la carpeta **`dist/`** contiene todo lo necesario:
   - `index.html`, `assets/` (JS y CSS optimizados con hash)
   - `images/` (logo, afiche y banner Open Graph 820×312)
   - `favicon.png`, `robots.txt`, `sitemap.xml`
   - `.htaccess` (Apache/cPanel), `_redirects` y `_headers` (Netlify / Cloudflare Pages)

---

## 3. Opción A: Hosting compartido (cPanel / Apache)

### Forma rápida sin compilar (descarga directa desde GitHub)
Cada vez que se actualiza la rama `main`, GitHub compila automáticamente el sitio:
1. Descarga **`uniendobarrios-hosting-listo.zip`** desde la sección **Releases (`hosting-actual`)** de GitHub (o los archivos ya compilados desde la rama **`hosting`**).
2. Entra a **cPanel → Administrador de archivos → `public_html/`**.
3. Sube `uniendobarrios-hosting-listo.zip`, haz clic derecho → **Extraer (Extract)** en `public_html/` y luego borra el `.zip`.

### Forma manual desde tu computador (`dist/`)
1. Entra a tu **cPanel → Administrador de archivos** (o conéctate por FTP/SFTP con FileZilla).
2. Abre la carpeta pública del dominio (normalmente `public_html/`).
3. En cPanel, arriba a la derecha haz clic en **Configuración** y marca **"Mostrar archivos ocultos (dotfiles)"** para ver el archivo `.htaccess`.
4. Sube **todo el contenido interno de la carpeta `dist/`** dentro de `public_html/` (no subas la carpeta `dist` en sí, sino los archivos que están adentro: `index.html`, `.htaccess`, `assets/`, `images/`, etc.).
5. El archivo `public/.htaccess` (también respaldado en `deploy/cpanel/.htaccess`) ya incluye:
   - Redirección automática a **HTTPS** y de `www.uniendobarrios.cl` → `https://uniendobarrios.cl`.
   - Reescritura SPA para que al recargar `/historia`, `/eventos/rescatando-la-memoria-de-paipote`, `/noticias/...` o `/admin/login` nunca dé error 404 de Apache.
   - Compresión Gzip/Brotli, caché de 1 año para `assets/` y cabeceras de seguridad (CSP compatible con Supabase, Google Fonts, Google Maps y YouTube).

---

## 4. Opción B: VPS con Nginx (Ubuntu / Debian)

1. Sube la carpeta `dist/` al servidor, por ejemplo en `/var/www/uniendobarrios/dist`:
   ```bash
   sudo mkdir -p /var/www/uniendobarrios
   scp -r dist/ usuario@TU_IP:/var/www/uniendobarrios/
   ```
2. Copia la configuración lista de Nginx desde `deploy/nginx/nginx.conf`:
   ```bash
   sudo cp deploy/nginx/nginx.conf /etc/nginx/sites-available/uniendobarrios.cl
   sudo ln -s /etc/nginx/sites-available/uniendobarrios.cl /etc/nginx/sites-enabled/
   sudo nginx -t
   ```
3. Activa certificado **SSL gratis** con Let's Encrypt (Certbot):
   ```bash
   sudo apt update && sudo apt install -y certbot python3-certbot-nginx
   sudo certbot --nginx -d uniendobarrios.cl -d www.uniendobarrios.cl
   sudo systemctl reload nginx
   ```

---

## 5. Opción C: Netlify, Vercel o Cloudflare Pages (despliegue automático por Git)

### Netlify
1. Crea cuenta en [netlify.com](https://www.netlify.com) → **Add new site → Import from Git** y selecciona el repositorio.
2. Configuración:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
3. En **Site settings → Environment variables**, agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (si usas Supabase propio).
4. Los archivos `public/_redirects`, `public/_headers` y `deploy/netlify/netlify.toml` configuran automáticamente las rutas SPA, redirección `www → sin www` y seguridad.

### Vercel
1. Entra a [vercel.com](https://vercel.com) → **Add New Project** → importa el repositorio.
2. Vercel detectará `vercel.json` automáticamente (`npm run build`, carpeta `dist`, redirección `www → sin www`, rewrites SPA y cabeceras CSP).
3. Agrega las variables de entorno en **Settings → Environment Variables** y presiona **Deploy**.

### Cloudflare Pages
1. Entra a [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Pages → Connect to Git**.
2. Configuración:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. `public/_redirects` y `public/_headers` (respaldados en `deploy/cloudflare/`) se aplican automáticamente.

---

## 6. Apuntar el dominio `uniendobarrios.cl` (DNS en NIC Chile)

1. Ingresa a [nic.cl](https://www.nic.cl) con tu cuenta del dominio `uniendobarrios.cl`.
2. **Si usas cPanel o VPS:**
   - Configura los **Servidores de Nombre (DNS)** de tu proveedor de hosting, o en tu zona DNS crea:
     - Registro **A** para `@` (`uniendobarrios.cl`) → IP de tu servidor.
     - Registro **CNAME** para `www` → `uniendobarrios.cl`.
3. **Si usas Netlify / Vercel / Cloudflare Pages:**
   - Agrega el dominio personalizado `uniendobarrios.cl` y `www.uniendobarrios.cl` en el panel de la plataforma y copia exactamente los registros **A** / **CNAME** o **Nameservers** que te indiquen.
4. La propagación DNS suele demorar entre 15 minutos y 24 horas. Luego activa el certificado **SSL / HTTPS** (Let's Encrypt / AutoSSL en cPanel o automático en Netlify/Vercel/Cloudflare).

---

## 7. Configurar datos de contacto del sitio

Todo está centralizado en un solo archivo: [`src/config/site.ts`](./src/config/site.ts):
- `WHATSAPP_PUBLICIDAD = "56951409184"`
- `email: "contacto@uniendobarrios.cl"`
- `domain: "uniendobarrios.cl"`
- `socials` (Instagram, Facebook y YouTube)
- Imágenes locales: `public/images/logo-uniendo-barrios.jpg`, `public/images/afiche-paipote.jpg` y `public/images/og-banner.jpg` (820×312).

---

## 8. Checklist de verificación post-despliegue

- [ ] `https://uniendobarrios.cl` carga con candado HTTPS válido.
- [ ] `http://uniendobarrios.cl` y `https://www.uniendobarrios.cl` redirigen (301) a `https://uniendobarrios.cl`.
- [ ] Recargar rutas profundas (`/historia`, `/eventos`, `/eventos/rescatando-la-memoria-de-paipote`, `/noticias`, `/noticias/un-encuentro-con-la-memoria`, `/videos`, `/colaboradores`, `/contacto`, `/admin/login`) responde correctamente sin error 404 del servidor.
- [ ] Una ruta inexistente (ej. `/no-existe`) muestra la página 404 con diseño de Uniendo Barrios.
- [ ] El botón **Login** del encabezado y `/admin/login` permiten ingresar al panel de administración y ver los 6 módulos.
- [ ] Probar crear/editar una noticia con fotos y URL de YouTube, y comprobar la vista previa y el carrusel de galería.
- [ ] Enviar un mensaje de prueba desde `/contacto` y verificar que aparece en la pestaña **Mensajes** de `/admin`.
- [ ] Verificar que todos los botones **Contacto Directo** (header, flotante, hero, tarjetas, contacto y footer) abren `https://wa.me/56951409184?text=...`.
- [ ] Comprobar que `https://uniendobarrios.cl/robots.txt` y `https://uniendobarrios.cl/sitemap.xml` abren correctamente.
- [ ] Probar vista móvil, tablet y escritorio + auditoría Lighthouse en Chrome DevTools.

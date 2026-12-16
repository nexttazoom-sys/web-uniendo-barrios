# Agrupación Cultural Uniendo Barrios – Paipote (`uniendobarrios.cl`)

Sitio web oficial de la **Agrupación Cultural Uniendo Barrios** de Paipote, Atacama, Chile. Desarrollado en React, TypeScript, Vite, Tailwind CSS, TanStack Router y soporte híbrido (autónomo local o Supabase propio).

## Características principales

- **Portada dinámica:** carrusel automático con vigencia por fechas, barras de progreso, pausa al hover, swipe móvil, cinta animada y franja de colaboradores.
- **Secciones públicas:** `/` (Inicio), `/historia` (línea de tiempo + galería con lightbox), `/eventos` y `/eventos/:slug`, `/noticias` y `/noticias/:slug` (galería de hasta 10 fotos, texto enriquecido, embed de YouTube y botones para compartir), `/videos`, `/colaboradores`, `/contacto` y página 404 de marca.
- **Botón "Contacto Directo":** integrado en toda la web y flotante con pulso, conectado al WhatsApp oficial `+56 9 5140 9184` (configurable en `src/config/site.ts`).
- **Panel de administración (`/admin` y `/admin/login`):** gestión completa de portada, eventos, noticias, videos, colaboradores y bandeja de mensajes, con texto enriquecido, optimización de imágenes al subir, buscador, filtros de estado, programación por fecha, vista previa y reordenamiento.
- **Listo para cualquier hosting:** genera una carpeta estática `dist/` con configuraciones preparadas para cPanel/Apache, VPS Nginx, Netlify, Vercel y Cloudflare Pages.

## Desarrollo local

```bash
npm install
cp .env.example .env
npm run dev
```

## Comandos disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo local |
| `npm run build` | Compila la versión de producción en `dist/` |
| `npm run preview` | Previsualiza localmente la carpeta `dist/` |
| `npm run typecheck` | Verifica tipos con TypeScript |
| `npm run test` | Ejecuta las pruebas unitarias con Vitest |
| `npm run lint` | Revisa reglas de ESLint |
| `npm run create-admin` | Crea el usuario administrador en tu Supabase propio |

## Documentación de despliegue y backend

- **Guía de despliegue (cPanel, Nginx, Netlify, Vercel, Cloudflare + DNS):** [DEPLOY.md](./DEPLOY.md)
- **Migración de Supabase y alternativa autohospedada:** [MIGRACION_SUPABASE.md](./MIGRACION_SUPABASE.md)
- **Archivos listos por hosting:** carpeta [`deploy/`](./deploy/)

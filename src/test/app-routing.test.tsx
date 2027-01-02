import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { SITE_CONFIG, WHATSAPP_PUBLICIDAD } from "@/config/site";
import { createSeedStore, fetchPublicContent, loginAdmin, sha256Hex } from "@/lib/cms";
import {
  createSeedEconomicos,
  economicAdFormSchema,
  economicAdWhatsAppUrl,
  formatCLP,
  normalizeChileanWhatsApp,
} from "@/lib/economicos";
import {
  bannerIsActive,
  contactSchema,
  nav,
  pageHead,
  site,
  slugify,
  whatsappUrl,
  youtubeId,
  youtubeWatchUrl,
} from "@/lib/community";
import { routeTree } from "@/routeTree.gen";

describe("App routing (exact 7 sections + admin)", () => {
  const createTestRouter = () =>
    createRouter({ routeTree, context: { queryClient: new QueryClient() } });

  it("exposes exactly the 7 required navigation sections", () => {
    expect(nav.map(([, to]) => to)).toEqual([
      "/",
      "/historia",
      "/noticias",
      "/emprendedores",
      "/economicos",
      "/contacto",
      "/login",
    ]);
  });

  it("matches all 7 public sections, blog details, and private /admin routes", () => {
    const router = createTestRouter();
    const paths = [
      "/",
      "/historia",
      "/noticias",
      "/noticias/un-encuentro-con-la-memoria",
      "/emprendedores",
      "/emprendedores/panaderia-paipote",
      "/economicos",
      "/economicos/ad-destacado-uniendo-barrios",
      "/contacto",
      "/login",
      "/admin",
      "/admin/cualquier-ruta",
    ];

    for (const path of paths) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("renders news detail, entrepreneur detail, /login, and /admin routes directly under root", () => {
    const router = createTestRouter();

    expect(
      router.matchRoutes("/noticias/un-encuentro-con-la-memoria").map((m) => m.routeId),
    ).toEqual([rootRouteId, "/noticias/$slug"]);

    expect(
      router.matchRoutes("/emprendedores/panaderia-paipote").map((m) => m.routeId),
    ).toEqual([rootRouteId, "/emprendedores/$slug"]);

    expect(
      router.matchRoutes("/economicos/ad-destacado-uniendo-barrios").map((m) => m.routeId),
    ).toEqual([rootRouteId, "/economicos/$id"]);

    expect(router.matchRoutes("/login").map((m) => m.routeId)).toEqual([rootRouteId, "/login"]);

    expect(router.matchRoutes("/admin/cualquier-ruta").map((m) => m.routeId)).toEqual([
      rootRouteId,
      "/admin/$",
    ]);
  });

  it("no longer matches removed legacy routes (/eventos, /videos, /colaboradores)", () => {
    const router = createTestRouter();
    for (const removed of ["/eventos", "/videos", "/colaboradores"]) {
      const matches = router.matchRoutes(removed);
      expect(matches.at(-1)?.routeId).toBe(rootRouteId);
    }
  });
});

describe("Independent site config & assets", () => {
  it("centralizes WhatsApp, email, domain, and 1200x630 OG image without Lovable URLs", () => {
    expect(WHATSAPP_PUBLICIDAD).toBe("56951409184");
    expect(site.whatsapp).toBe("56951409184");
    expect(site.email).toBe("contacto@uniendobarrios.cl");
    expect(SITE_CONFIG.domain).toBe("uniendobarrios.cl");
    expect(SITE_CONFIG.logo).toBe("/images/logo-uniendo-barrios.jpg");
    expect(SITE_CONFIG.defaultAfiche).toBe("/images/afiche-paipote.jpg");
    expect(SITE_CONFIG.defaultBanner).toBe("/images/og-social.jpg");
    expect(SITE_CONFIG.logo).not.toContain("__l5e");
    expect(SITE_CONFIG.defaultBanner).not.toContain("__l5e");
    expect(whatsappUrl("Hola Uniendo Barrios")).toBe(
      "https://wa.me/56951409184?text=Hola%20Uniendo%20Barrios",
    );
  });

  it("builds local SEO and Open Graph metadata with 1200x630 default or custom image", () => {
    const defaultHead = pageHead("Inicio", "Descripción");
    const ogImage = defaultHead.meta.find(
      (m) => "property" in m && m.property === "og:image",
    ) as { content?: string } | undefined;
    expect(ogImage?.content).toBe("https://uniendobarrios.cl/images/og-social.jpg");

    const customHead = pageHead("Noticia", "Extracto", "https://cdn.example.com/foto.jpg");
    const customOg = customHead.meta.find(
      (m) => "property" in m && m.property === "og:image",
    ) as { content?: string } | undefined;
    expect(customOg?.content).toBe("https://cdn.example.com/foto.jpg");
  });
});

describe("Community helpers & hybrid CMS", () => {
  it("loads seeded public content cleanly without any database configured", async () => {
    const seed = createSeedStore();
    expect(seed.content.banners.length).toBeGreaterThanOrEqual(2);
    expect(seed.content.banners.some((b) => b.title.includes("Cursos y Talleres 2027"))).toBe(false);
    expect(Array.isArray(seed.content.entrepreneurs)).toBe(true);
    expect(seed.content.collaborators.length).toBeGreaterThanOrEqual(2);

    const content = await fetchPublicContent();
    expect(content.banners.length).toBeGreaterThanOrEqual(1);
    expect(content.news[0]?.slug).toBe("un-encuentro-con-la-memoria");
  });

  it("rejects invalid login attempts with generic error message", async () => {
    const res = await loginAdmin("usuario_invalido", "clave_incorrecta");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.message).toContain("No pudimos iniciar sesión");
    }
    const digest = await sha256Hex("test");
    expect(digest).toHaveLength(64);
  });

  it("parses valid YouTube URLs (watch, youtu.be, shorts, embed, live) and rejects invalid ones", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ?si=abc")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/live/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeWatchUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    );
    expect(youtubeId("https://example.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(youtubeId("javascript:alert(1)")).toBeNull();
    expect(youtubeId("")).toBeNull();
  });

  it("slugifies Spanish titles with accents cleanly", () => {
    expect(slugify("Emprendedores de Paipote: ¡Café y Panadería!")).toBe(
      "emprendedores-de-paipote-cafe-y-panaderia",
    );
  });

  it("validates contact form submissions", () => {
    expect(
      contactSchema.safeParse({
        name: "María González",
        email: "maria@paipote.cl",
        reason: "Reportaje en Emprendedores",
        message: "Hola, me gustaría postular mi emprendimiento local para un reportaje.",
      }).success,
    ).toBe(true);

    expect(
      contactSchema.safeParse({
        name: "A",
        email: "no-es-correo",
        reason: "",
        message: "Corto",
      }).success,
    ).toBe(false);
  });

  it("evaluates banner visibility windows correctly", () => {
    expect(
      bannerIsActive(
        {
          status: "published",
          active: true,
          publish_at: "2026-01-01T00:00:00Z",
          starts_at: "2026-06-01T00:00:00Z",
          ends_at: "2026-12-31T23:59:59Z",
        },
        "2026-12-15T12:00:00Z",
      ),
    ).toBe(true);

    expect(
      bannerIsActive(
        {
          status: "draft",
          active: true,
          publish_at: "2026-01-01T00:00:00Z",
        },
        "2026-12-15T12:00:00Z",
      ),
    ).toBe(false);
  });
});

describe("Los Económicos classifieds helpers", () => {
  it("provides all 8 required initial categories and featured ad seed", () => {
    const seed = createSeedEconomicos();
    expect(seed.categories.map((c) => c.name)).toEqual([
      "Vehículos",
      "Propiedades y Arriendos",
      "Empleos",
      "Servicios y Oficios",
      "Compra y Venta",
      "Emprendimientos Locales",
      "Mascotas",
      "Otros",
    ]);
    expect(seed.ads.some((a) => a.is_featured)).toBe(true);
  });

  it("formats CLP prices or A convenir, normalizes Chilean WhatsApp, and builds wa.me URL", () => {
    expect(formatCLP(25000)).toContain("25.000");
    expect(formatCLP(null)).toBe("A convenir");
    expect(normalizeChileanWhatsApp("9 5140 9184")).toBe("+56951409184");
    expect(normalizeChileanWhatsApp("+56951409184")).toBe("+56951409184");
    expect(normalizeChileanWhatsApp("12345")).toBeNull();

    const wa = economicAdWhatsAppUrl({
      title: "Flete en Paipote",
      contact_phone: "+56951409184",
    });
    expect(wa).toContain("https://wa.me/56951409184?text=");
    expect(decodeURIComponent(wa)).toContain("Flete en Paipote");
  });

  it("validates economic ad form payload including 80-char title and +569 phone", () => {
    const ok = economicAdFormSchema.safeParse({
      category_id: "cat-servicios",
      title: "Gasfitería rápida en Estación Paipote",
      description: "Atención a domicilio en Paipote, Copiapó y Tierra Amarilla.",
      price: null,
      sector: "Estación Paipote",
      contact_phone: "951409184",
      images: [],
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.contact_phone).toBe("+56951409184");
    }

    const tooLong = economicAdFormSchema.safeParse({
      category_id: "cat-servicios",
      title: "A".repeat(81),
      description: "Descripción válida de prueba.",
      price: 10000,
      sector: "Copiapó",
      contact_phone: "+56951409184",
      images: [],
    });
    expect(tooLong.success).toBe(false);
  });
});

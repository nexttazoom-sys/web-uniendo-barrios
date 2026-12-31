import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { SITE_CONFIG, WHATSAPP_PUBLICIDAD } from "@/config/site";
import { createSeedStore, fetchPublicContent, loginAdmin, sha256Hex } from "@/lib/cms";
import {
  bannerIsActive,
  contactSchema,
  pageHead,
  site,
  slugify,
  whatsappUrl,
  youtubeId,
} from "@/lib/community";
import { routeTree } from "@/routeTree.gen";

describe("App routing", () => {
  const createTestRouter = () =>
    createRouter({ routeTree, context: { queryClient: new QueryClient() } });

  it("matches all public routes, /admin, /admin/login, and /admin/*", () => {
    const router = createTestRouter();
    const paths = [
      "/",
      "/historia",
      "/eventos",
      "/eventos/rescatando-la-memoria-de-paipote",
      "/noticias",
      "/noticias/un-encuentro-con-la-memoria",
      "/videos",
      "/colaboradores",
      "/contacto",
      "/admin",
      "/admin/login",
      "/admin/cualquier-ruta",
    ];

    for (const path of paths) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("renders event, news detail, and admin routes directly under root", () => {
    const router = createTestRouter();

    expect(
      router.matchRoutes("/eventos/rescatando-la-memoria-de-paipote").map((m) => m.routeId),
    ).toEqual([rootRouteId, "/eventos/$slug"]);

    expect(
      router.matchRoutes("/noticias/un-encuentro-con-la-memoria").map((m) => m.routeId),
    ).toEqual([rootRouteId, "/noticias/$slug"]);

    expect(router.matchRoutes("/admin/login").map((m) => m.routeId)).toEqual([
      rootRouteId,
      "/admin/login",
    ]);

    expect(router.matchRoutes("/admin/cualquier-ruta").map((m) => m.routeId)).toEqual([
      rootRouteId,
      "/admin/$",
    ]);
  });
});

describe("Independent site config & assets", () => {
  it("centralizes WhatsApp, email, domain, and local images without Lovable URLs", () => {
    expect(WHATSAPP_PUBLICIDAD).toBe("56951409184");
    expect(site.whatsapp).toBe("56951409184");
    expect(site.email).toBe("contacto@uniendobarrios.cl");
    expect(SITE_CONFIG.domain).toBe("uniendobarrios.cl");
    expect(SITE_CONFIG.logo).toBe("/images/logo-uniendo-barrios.jpg");
    expect(SITE_CONFIG.defaultAfiche).toBe("/images/afiche-paipote.jpg");
    expect(SITE_CONFIG.defaultBanner).toBe("/images/og-banner.jpg");
    expect(SITE_CONFIG.logo).not.toContain("__l5e");
    expect(SITE_CONFIG.defaultBanner).not.toContain("__l5e");
    expect(whatsappUrl("Hola Uniendo Barrios")).toBe(
      "https://wa.me/56951409184?text=Hola%20Uniendo%20Barrios",
    );
  });

  it("builds local SEO and Open Graph metadata with default or custom image", () => {
    const defaultHead = pageHead("Inicio", "Descripción");
    const ogImage = defaultHead.meta.find(
      (m) => "property" in m && m.property === "og:image",
    ) as { content?: string } | undefined;
    expect(ogImage?.content).toBe("https://uniendobarrios.cl/images/og-banner.jpg");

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
    expect(seed.content.events.some((e) => e.slug === "rescatando-la-memoria-de-paipote")).toBe(
      false,
    );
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

  it("parses valid YouTube URLs and rejects invalid ones", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://example.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(youtubeId("")).toBeNull();
  });

  it("slugifies Spanish titles with accents cleanly", () => {
    expect(slugify("Rescatando la Memoria de Paipote: ¡Encuentro 2026!")).toBe(
      "rescatando-la-memoria-de-paipote-encuentro-2026",
    );
  });

  it("validates contact form submissions", () => {
    expect(
      contactSchema.safeParse({
        name: "María González",
        email: "maria@paipote.cl",
        reason: "Cursos y talleres",
        message: "Hola, me gustaría inscribirme en el taller de música.",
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

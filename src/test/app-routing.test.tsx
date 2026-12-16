import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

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

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  const createTestRouter = () =>
    createRouter({ routeTree, context: { queryClient: new QueryClient() } });

  it("matches all public routes, /admin, and /admin/login", () => {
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
    ];

    for (const path of paths) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("renders event, news detail, and admin login pages directly under root", () => {
    const router = createTestRouter();

    const eventMatches = router.matchRoutes("/eventos/rescatando-la-memoria-de-paipote");
    expect(eventMatches.map((m) => m.routeId)).toEqual([rootRouteId, "/eventos/$slug"]);

    const newsMatches = router.matchRoutes("/noticias/un-encuentro-con-la-memoria");
    expect(newsMatches.map((m) => m.routeId)).toEqual([rootRouteId, "/noticias/$slug"]);

    const loginMatches = router.matchRoutes("/admin/login");
    expect(loginMatches.map((m) => m.routeId)).toEqual([rootRouteId, "/admin/login"]);

    const privateSubpathMatches = router.matchRoutes("/admin/cualquier-ruta");
    expect(privateSubpathMatches.map((m) => m.routeId)).toEqual([rootRouteId, "/admin/$"]);
  });
});

describe("Community helpers", () => {
  it("connects the official WhatsApp number +56 9 5140 9184", () => {
    expect(site.whatsapp).toBe("56951409184");
    expect(site.whatsappDisplay).toBe("+56 9 5140 9184");
    expect(whatsappUrl("Hola Uniendo Barrios")).toBe(
      "https://wa.me/56951409184?text=Hola%20Uniendo%20Barrios",
    );
  });

  it("builds local SEO and Open Graph metadata with default or custom image", () => {
    const defaultHead = pageHead("Inicio", "Descripción");
    const ogImage = defaultHead.meta.find(
      (m) => "property" in m && m.property === "og:image",
    ) as { content?: string } | undefined;
    expect(ogImage?.content).toContain("https://uniendobarrios.cl/");

    const customHead = pageHead("Noticia", "Extracto", "https://cdn.example.com/foto.jpg");
    const customOg = customHead.meta.find(
      (m) => "property" in m && m.property === "og:image",
    ) as { content?: string } | undefined;
    expect(customOg?.content).toBe("https://cdn.example.com/foto.jpg");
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

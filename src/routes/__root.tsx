import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

import logo from "@/assets/uniendo-barrios-logo.jpeg.asset.json";
import { ContactButton, SiteShell } from "@/components/community/site";
import { supabase } from "@/integrations/supabase/client";
import { site } from "@/lib/community";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

const organizationJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: site.name,
  url: site.url,
  email: site.email,
  telephone: site.whatsappDisplay,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Paipote",
    addressRegion: "Atacama",
    addressCountry: "CL",
  },
  sameAs: [site.socials.instagram, site.socials.facebook, site.socials.youtube],
});

function NotFoundComponent() {
  return (
    <section className="not-found-page container">
      <img src={logo.url} width="84" height="84" alt="Uniendo Barrios – Paipote" />
      <span className="hero-kicker">ERROR 404</span>
      <h1>
        ESTA PÁGINA SE PERDIÓ EN EL <mark>BARRIO</mark>
      </h1>
      <p>
        La ruta que buscas no existe o fue movida. Volvamos a encontrarnos en la portada de Uniendo
        Barrios o escríbenos directo.
      </p>
      <div className="hero-buttons" style={{ justifyContent: "center" }}>
        <Link to="/" className="button-primary">
          <ArrowLeft size={18} />
          Volver al inicio
        </Link>
        <ContactButton message="Hola, llegué a una página no encontrada en uniendobarrios.cl." />
      </div>
    </section>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <section className="not-found-page container">
      <img src={logo.url} width="76" height="76" alt="Uniendo Barrios – Paipote" />
      <span className="hero-kicker">UPS</span>
      <h1>NO PUDIMOS CARGAR ESTA PÁGINA</h1>
      <p>Ocurrió un problema inesperado. Puedes intentar nuevamente o volver al inicio.</p>
      <div className="hero-buttons" style={{ justifyContent: "center" }}>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="button-primary"
        >
          Intentar de nuevo
        </button>
        <a href="/" className="button-secondary">
          Volver al inicio
        </a>
      </div>
    </section>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Uniendo Barrios – Paipote" },
      {
        name: "description",
        content:
          "Agrupación Cultural Uniendo Barrios de Paipote, Atacama, Chile. Cultura, alegría, talleres y comunidad.",
      },
      { name: "author", content: site.name },
      { property: "og:title", content: "Uniendo Barrios – Paipote" },
      {
        property: "og:description",
        content: "Cultura, alegría y comunidad en Paipote, Atacama, Chile.",
      },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "es_CL" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Anton&family=Outfit:wght@400;500;600;700;800&display=swap",
      },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: organizationJsonLd,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <SiteShell><Outlet /></SiteShell> breaks all child routes. */}
      <SiteShell>
        <Outlet />
      </SiteShell>
    </QueryClientProvider>
  );
}

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  HeadContent,
  createRootRouteWithContext,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { ContactButton, SiteShell } from "@/components/community/site";
import { site } from "@/lib/community";

function NotFoundComponent() {
  return (
    <section className="not-found-page container">
      <img src={site.logo} width="84" height="84" alt="Uniendo Barrios – Paipote" />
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

  return (
    <section className="not-found-page container">
      <img src={site.logo} width="76" height="76" alt="Uniendo Barrios – Paipote" />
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
      { title: "Uniendo Barrios – Paipote" },
      {
        name: "description",
        content:
          "Agrupación Cultural Uniendo Barrios de Paipote, Atacama, Chile. Cultura, alegría, talleres y comunidad.",
      },
      { property: "og:title", content: "Uniendo Barrios – Paipote" },
      {
        property: "og:description",
        content: "Cultura, alegría y comunidad en Paipote, Atacama, Chile.",
      },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "es_CL" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <HeadContent />
      <SiteShell>
        <Outlet />
      </SiteShell>
    </QueryClientProvider>
  );
}

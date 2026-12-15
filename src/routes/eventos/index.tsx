import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { contentQuery } from "@/lib/content-query";
import { pageHead } from "@/lib/community";
import { PageIntro, FinalCTA } from "@/components/community/site";
import { RecordCard } from "@/components/community/content";

export const Route = createFileRoute("/eventos/")({
  validateSearch: z.object({
    periodo: z.string().optional(),
    categoria: z.string().optional(),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  component: Events,
  head: () =>
    pageHead(
      "Eventos y talleres",
      "Encuentros comunitarios, cursos y talleres de Uniendo Barrios en Paipote.",
    ),
});

function Events() {
  const { data } = useSuspenseQuery(contentQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = new Date().toISOString().slice(0, 10);

  const records = data.events.filter((r) => {
    const matchesPeriod =
      search.periodo === "pasados" ? (r.event_date ?? "") < today : (r.event_date ?? "") >= today;
    const category = (r.category ?? "").toLowerCase();
    const matchesCategory =
      !search.categoria ||
      category === "cursos y talleres" ||
      category.includes("curso") ||
      category.includes("taller");
    return matchesPeriod && matchesCategory;
  });

  return (
    <>
      <PageIntro
        label="HAY UN LUGAR PARA TI"
        title="NOS"
        accent="ENCONTRAMOS"
        description="Cultura, alegría y experiencias para compartir. Descubre lo que viene en nuestros barrios."
      />
      <div className="container page-content">
        <div className="filters">
          <button
            className={`filter-button ${search.periodo !== "pasados" ? "selected" : ""}`}
            onClick={() => navigate({ search: { ...search, periodo: "proximos" } })}
          >
            Próximos encuentros
          </button>
          <button
            className={`filter-button ${search.periodo === "pasados" ? "selected" : ""}`}
            onClick={() => navigate({ search: { ...search, periodo: "pasados" } })}
          >
            Eventos pasados
          </button>
          <button
            className={`filter-button ${search.categoria ? "selected" : ""}`}
            onClick={() =>
              navigate({
                search: search.categoria
                  ? { periodo: search.periodo ?? "proximos" }
                  : { ...search, categoria: "talleres" },
              })
            }
          >
            Cursos y Talleres
          </button>
        </div>
        {records.length ? (
          <div className="cards-grid">
            {records.map((r) => (
              <RecordCard key={r.id} record={r} type="events" />
            ))}
          </div>
        ) : (
          <p className="empty-note">
            Pronto compartiremos nuevas actividades en esta categoría. ¡Sigamos encontrándonos!
          </p>
        )}
      </div>
      <FinalCTA />
    </>
  );
}

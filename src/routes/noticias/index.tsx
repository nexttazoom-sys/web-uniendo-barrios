import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { contentQuery } from "@/lib/content-query";
import { pageHead } from "@/lib/community";
import { PageIntro, FinalCTA } from "@/components/community/site";
import { RecordCard } from "@/components/community/content";

export const Route = createFileRoute("/noticias/")({
  validateSearch: z.object({
    q: z.string().optional(),
    categoria: z.string().optional(),
    pagina: z.number().optional(),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  component: News,
  head: () =>
    pageHead(
      "Noticias y Blog",
      "Novedades, crónicas e historias de la Agrupación Cultural Uniendo Barrios en Paipote, Atacama.",
    ),
});

function News() {
  const { data } = useSuspenseQuery(contentQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const categories = Array.from(
    new Set(data.news.map((n) => n.category?.trim()).filter((c): c is string => Boolean(c))),
  );

  const filtered = data.news.filter((r) => {
    const matchesQuery = `${r.title} ${r.category ?? ""} ${r.body ?? ""}`
      .toLowerCase()
      .includes((search.q ?? "").toLowerCase());
    const matchesCategory =
      !search.categoria ||
      (r.category ?? "").toLowerCase() === search.categoria.toLowerCase();
    return matchesQuery && matchesCategory;
  });

  const totalPages = Math.ceil(filtered.length / 6) || 1;
  const page = Math.max(1, Math.min(totalPages, search.pagina ?? 1));

  return (
    <>
      <PageIntro
        label="NOTICIAS · BLOG COMUNITARIO"
        title="HISTORIAS QUE"
        accent="CONECTAN"
        description="La voz de nuestra comunidad. Crónicas, novedades e iniciativas de los barrios de Paipote."
      />
      <div className="container page-content">
        <div className="filters">
          <input
            className="search-input"
            aria-label="Buscar noticias"
            placeholder="Buscar una noticia o historia…"
            value={search.q ?? ""}
            onChange={(e) =>
              navigate({ search: { ...search, q: e.target.value, pagina: 1 }, replace: true })
            }
          />
          {categories.length > 0 && (
            <>
              <button
                className={`filter-button ${!search.categoria ? "selected" : ""}`}
                onClick={() =>
                  navigate({ search: { q: search.q, pagina: 1 }, replace: true })
                }
              >
                Todas
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`filter-button ${
                    search.categoria?.toLowerCase() === cat.toLowerCase() ? "selected" : ""
                  }`}
                  onClick={() =>
                    navigate({
                      search: { ...search, categoria: cat, pagina: 1 },
                      replace: true,
                    })
                  }
                >
                  {cat}
                </button>
              ))}
            </>
          )}
        </div>
        {filtered.length ? (
          <div className="cards-grid">
            {filtered.slice((page - 1) * 6, page * 6).map((r) => (
              <RecordCard key={r.id} record={r} type="news" />
            ))}
          </div>
        ) : (
          <p className="empty-note">No encontramos noticias con ese filtro o búsqueda.</p>
        )}
        <div className="pagination">
          {page > 1 && (
            <button
              className="button-secondary"
              onClick={() => navigate({ search: { ...search, pagina: page - 1 } })}
            >
              Anterior
            </button>
          )}
          {filtered.length > 6 && (
            <span>
              Página {page} de {totalPages}
            </span>
          )}
          {page * 6 < filtered.length && (
            <button
              className="button-secondary"
              onClick={() => navigate({ search: { ...search, pagina: page + 1 } })}
            >
              Siguiente
            </button>
          )}
        </div>
      </div>
      <FinalCTA />
    </>
  );
}

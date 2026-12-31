import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Store } from "lucide-react";
import { contentQuery } from "@/lib/content-query";
import { pageHead } from "@/lib/community";
import { PageIntro, FinalCTA, ContactButton } from "@/components/community/site";
import { RecordCard } from "@/components/community/content";

export const Route = createFileRoute("/emprendedores/")({
  validateSearch: z.object({
    q: z.string().optional(),
    categoria: z.string().optional(),
    pagina: z.number().optional(),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  component: Entrepreneurs,
  head: () =>
    pageHead(
      "Emprendedores de Paipote",
      "Reportajes locales en video a emprendedores, oficios y proyectos de Paipote, Atacama.",
    ),
});

function Entrepreneurs() {
  const { data } = useSuspenseQuery(contentQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  const categories = Array.from(
    new Set(
      data.entrepreneurs
        .map((item) => item.category?.trim())
        .filter((c): c is string => Boolean(c)),
    ),
  );

  const filtered = data.entrepreneurs.filter((r) => {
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
        label="REPORTAJES LOCALES · TALENTO DE BARRIO"
        title="NUESTROS"
        accent="EMPRENDEDORES"
        description="Conoce en video las historias, oficios y negocios locales que impulsan a Paipote día a día."
      />
      <div className="container page-content">
        {data.entrepreneurs.length > 0 && (
          <div className="filters">
            <input
              className="search-input"
              aria-label="Buscar reportajes de emprendedores"
              placeholder="Buscar un emprendimiento o reportaje…"
              value={search.q ?? ""}
              onChange={(e) =>
                navigate({ search: { ...search, q: e.target.value, pagina: 1 }, replace: true })
              }
            />
            {categories.length > 0 && (
              <>
                <button
                  className={`filter-button ${!search.categoria ? "selected" : ""}`}
                  onClick={() => navigate({ search: { q: search.q, pagina: 1 }, replace: true })}
                >
                  Todos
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
        )}

        {filtered.length > 0 ? (
          <div className="entrepreneurs-grid">
            {filtered.slice((page - 1) * 6, page * 6).map((r) => (
              <RecordCard key={r.id} record={r} type="entrepreneurs" />
            ))}
          </div>
        ) : data.entrepreneurs.length > 0 ? (
          <p className="empty-note">No encontramos reportajes con ese filtro o búsqueda.</p>
        ) : (
          <section className="empty-feature-card">
            <div className="empty-feature-icon">
              <Store size={32} />
            </div>
            <h2>PRONTO COMPARTIREMOS LOS PRIMEROS REPORTAJES</h2>
            <p>
              Este espacio está listo para visibilizar en video a emprendedores, almacenes,
              artesanos y oficios de Paipote. Si tienes un emprendimiento local y quieres participar,
              escríbenos.
            </p>
            <div className="empty-feature-actions">
              <ContactButton message="Hola, tengo un emprendimiento en Paipote y me gustaría participar en la sección Emprendedores." />
              <Link to="/contacto" className="button-secondary">
                Enviar propuesta
              </Link>
            </div>
          </section>
        )}

        {filtered.length > 6 && (
          <div className="pagination">
            {page > 1 && (
              <button
                className="button-secondary"
                onClick={() => navigate({ search: { ...search, pagina: page - 1 } })}
              >
                Anterior
              </button>
            )}
            <span>
              Página {page} de {totalPages}
            </span>
            {page * 6 < filtered.length && (
              <button
                className="button-secondary"
                onClick={() => navigate({ search: { ...search, pagina: page + 1 } })}
              >
                Siguiente
              </button>
            )}
          </div>
        )}
      </div>
      <FinalCTA />
    </>
  );
}

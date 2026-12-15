import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { contentQuery } from "@/lib/content-query";
import { pageHead } from "@/lib/community";
import { PageIntro, FinalCTA } from "@/components/community/site";

export const Route = createFileRoute("/colaboradores")({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  component: Collaborators,
  head: () =>
    pageHead(
      "Nuestros colaboradores",
      "Agrupaciones, auspiciadores y aliados que hacen posible la cultura comunitaria en Paipote.",
    ),
});

function Collaborators() {
  const { data } = useSuspenseQuery(contentQuery);

  return (
    <>
      <PageIntro
        label="JUNTOS LLEGAMOS MÁS LEJOS"
        title="NUESTROS"
        accent="COLABORADORES"
        description="Agrupaciones, auspiciadores y aliados que comparten nuestras ganas de crear comunidad."
      />
      <div className="container page-content">
        <div className="collaborator-grid">
          {data.collaborators.map((r) => (
            <article key={r.id} className="collaborator-card">
              {r.image ? (
                <img src={r.image} alt={r.title} width="160" height="100" loading="lazy" />
              ) : r.title === "Kinross" ? (
                <span className="kinross-wordmark">
                  <span>◇</span>KINROSS
                </span>
              ) : (
                <span
                  className="participate-star"
                  style={{ position: "static", color: "var(--lime)" }}
                >
                  ✳
                </span>
              )}
              <h3>{r.title}</h3>
              <p>{r.category}</p>
            </article>
          ))}
        </div>
      </div>
      <FinalCTA />
    </>
  );
}

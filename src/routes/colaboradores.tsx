import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { contentQuery } from "@/lib/content-query";
import { pageHead } from "@/lib/community";
import { PageIntro, FinalCTA, ContactButton, Eyebrow, Reveal } from "@/components/community/site";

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

        <Reveal>
          <section className="join-collaborator-card">
            <div>
              <Eyebrow>SÚMATE A UNIENDO BARRIOS</Eyebrow>
              <h2>
                ¿QUIERES SER PARTE DE <em>NUESTROS ALIADOS?</em>
              </h2>
              <p>
                Invitamos a agrupaciones vecinales, clubes deportivos, organizaciones culturales y
                auspiciadores de Atacama a colaborar para llevar más cultura y alegría a Paipote.
              </p>
            </div>
            <div className="hero-buttons" style={{ marginTop: 0 }}>
              <ContactButton message="Hola, nos gustaría sumarnos como agrupación o auspiciador de Uniendo Barrios." />
              <Link to="/contacto" className="button-secondary">
                Escribir por formulario
                <ArrowUpRight size={18} />
              </Link>
            </div>
          </section>
        </Reveal>
      </div>
      <FinalCTA />
    </>
  );
}

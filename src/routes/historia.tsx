import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { contentQuery } from "@/lib/content-query";
import { pageHead, historyText } from "@/lib/community";
import { PageIntro, FinalCTA, ContactButton, Eyebrow, Reveal } from "@/components/community/site";
import { Gallery } from "@/components/community/content";
import photo from "@/assets/paipote-cultura.png.asset.json";

export const Route = createFileRoute("/historia")({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  component: History,
  head: () =>
    pageHead(
      "Nuestra historia",
      "Desde el aluvión de 2015 y nuestro nacimiento en 2016 junto a Kalambrester United Fútbol Club, Uniendo Barrios promueve cultura y alegría en Paipote.",
    ),
});

function History() {
  const { data } = useSuspenseQuery(contentQuery);

  const communityPhotos = Array.from(
    new Set([
      ...data.events.flatMap((e) => [e.image, ...(e.gallery ?? [])]),
      ...data.news.flatMap((n) => [n.image, ...(n.gallery ?? [])]),
      photo.url,
    ].filter(Boolean)),
  ).slice(0, 10);

  return (
    <>
      <PageIntro
        label="DE PAIPOTE, CON EL CORAZÓN"
        title="NUESTRA"
        accent="HISTORIA"
        description="Nacimos para volver a encontrarnos. Una historia de comunidad, resiliencia y cultura."
      />
      <div className="container page-content">
        <div className="history-grid">
          <div>
            <h2>
              DEL ENCUENTRO NACE
              <br />
              LA <em>ESPERANZA.</em>
            </h2>
            <p>{historyText}</p>
            <ContactButton message="Hola, quiero conocer más sobre la historia y actividades de Uniendo Barrios." />
          </div>
          <div>
            <img
              src={photo.url}
              alt="Ilustración de una celebración cultural comunitaria"
              width="1472"
              height="1104"
              fetchPriority="high"
            />
            <small className="illustration-note">
              Imagen ilustrativa de cultura comunitaria, no archivo histórico.
            </small>
          </div>
        </div>

        <Reveal>
          <div className="timeline">
            <div>
              <strong>2015</strong>
              <h3>El aluvión en Paipote</h3>
              <p>
                El gran aluvión dejó desolación y una profunda huella en nuestra comunidad de
                Paipote.
              </p>
            </div>
            <div>
              <strong>2016</strong>
              <h3>Nace Uniendo Barrios</h3>
              <p>
                Junto a Kalambrester United Fútbol Club, comenzamos a crear espacios de alegría y
                cultura.
              </p>
            </div>
            <div>
              <strong>HOY</strong>
              <h3>Seguimos conectando</h3>
              <p>Más agrupaciones, cursos, talleres, eventos y una identidad que construimos juntos.</p>
            </div>
          </div>
        </Reveal>

        <Reveal>
          <section className="history-gallery-section" aria-label="Galería comunitaria">
            <Eyebrow>MEMORIA EN IMÁGENES</Eyebrow>
            <h2>
              POSTALES DE <em>NUESTRA COMUNIDAD</em>
            </h2>
            <p className="history-gallery-lead">
              Haz clic sobre cualquier fotografía para abrirla en pantalla completa.
            </p>
            <Gallery images={communityPhotos} title="Uniendo Barrios – Paipote" />
          </section>
        </Reveal>
      </div>
      <FinalCTA />
    </>
  );
}

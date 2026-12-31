import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BookOpen, Landmark, Users } from "lucide-react";
import { contentQuery } from "@/lib/content-query";
import { pageHead, historyText, site } from "@/lib/community";
import { PageIntro, FinalCTA, ContactButton, Eyebrow, Reveal } from "@/components/community/site";
import { Gallery } from "@/components/community/content";

export const Route = createFileRoute("/historia")({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  component: History,
  head: () =>
    pageHead(
      "Historia de Paipote y Uniendo Barrios",
      "Memoria e identidad de Paipote: desde el aluvión de 2015 y el nacimiento de Uniendo Barrios en 2016 junto a Kalambrester United Fútbol Club hasta hoy.",
    ),
});

function History() {
  const { data } = useSuspenseQuery(contentQuery);

  const communityPhotos = Array.from(
    new Set(
      [
        ...data.news.flatMap((n) => [n.image, ...(n.gallery ?? [])]),
        site.defaultAfiche,
        site.defaultBanner,
      ].filter(Boolean),
    ),
  ).slice(0, 10);

  return (
    <>
      <PageIntro
        label="MEMORIA E IDENTIDAD DE PAIPOTE"
        title="NUESTRA"
        accent="HISTORIA"
        description="Charlas, crónicas, hitos y archivo comunitario que mantienen viva la identidad de nuestros barrios en Paipote, Atacama."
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
            <ContactButton message="Hola, quiero compartir historias, fotografías o conocer más sobre la memoria de Paipote." />
          </div>
          <div>
            <img
              src={site.defaultAfiche}
              alt="Afiche comunitario Rescatando la memoria de Paipote"
              width="1472"
              height="1104"
              fetchPriority="high"
            />
            <small className="illustration-note">
              Afiche comunitario de Agrupación Cultural Uniendo Barrios – Paipote.
            </small>
          </div>
        </div>

        <Reveal>
          <div className="timeline">
            <div>
              <strong>2015</strong>
              <h3>El aluvión en Paipote</h3>
              <p>
                El gran aluvión dejó desolación y una profunda huella en las familias y calles de
                nuestra localidad.
              </p>
            </div>
            <div>
              <strong>2016</strong>
              <h3>Nace Uniendo Barrios</h3>
              <p>
                Junto a Kalambrester United Fútbol Club, creamos espacios de alegría, cultura y
                reencuentro comunitario.
              </p>
            </div>
            <div>
              <strong>HOY</strong>
              <h3>Memoria e identidad viva</h3>
              <p>
                Seguimos rescatando crónicas, conversaciones y el patrimonio barrial junto a nuevas
                generaciones y agrupaciones locales.
              </p>
            </div>
          </div>
        </Reveal>

        <Reveal>
          <section className="history-pillars" aria-label="Pilares de memoria comunitaria">
            <article className="pillar-card">
              <BookOpen size={26} />
              <h3>Crónicas y relatos</h3>
              <p>
                Documentamos las voces de vecinos, dirigentes y familias que construyeron la vida
                cotidiana de Paipote.
              </p>
            </article>
            <article className="pillar-card">
              <Users size={26} />
              <h3>Charlas y encuentros</h3>
              <p>
                Espacios abiertos de conversación para reconocernos en la historia local y fortalecer
                el tejido comunitario.
              </p>
            </article>
            <article className="pillar-card">
              <Landmark size={26} />
              <h3>Archivo comunitario</h3>
              <p>
                Resguardamos fotografías, afiches y registros culturales que reflejan la identidad de
                nuestros barrios.
              </p>
            </article>
          </section>
        </Reveal>

        <Reveal>
          <section className="history-gallery-section" aria-label="Archivo fotográfico comunitario">
            <Eyebrow>ARCHIVO COMUNITARIO</Eyebrow>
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

import { createFileRoute } from "@tanstack/react-router";
import { pageHead, historyText } from "@/lib/community";
import { PageIntro, FinalCTA, ContactButton } from "@/components/community/site";
import photo from "@/assets/paipote-cultura.png.asset.json";

export const Route = createFileRoute("/historia")({
  component: History,
  head: () =>
    pageHead(
      "Nuestra historia",
      "Desde el aluvión de 2015 y nuestro nacimiento en 2016, Uniendo Barrios promueve cultura y alegría en Paipote.",
    ),
});

function History() {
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
            <ContactButton
              label="Conversemos por WhatsApp"
              message="Hola, quiero conocer más sobre la historia y actividades de Uniendo Barrios."
            />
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
        <div className="timeline">
          <div>
            <strong>2015</strong>
            <h3>Volver a levantarnos</h3>
            <p>El gran aluvión dejó una profunda huella en nuestra comunidad.</p>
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
            <p>Más agrupaciones, más encuentros y una identidad que construimos juntos.</p>
          </div>
        </div>
      </div>
      <FinalCTA />
    </>
  );
}

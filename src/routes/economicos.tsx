import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Construction, Tag } from "lucide-react";
import { pageHead } from "@/lib/community";
import { PageIntro, ContactButton, Eyebrow } from "@/components/community/site";

export const Route = createFileRoute("/economicos")({
  component: Economicos,
  head: () =>
    pageHead(
      "Económicos — Próximamente",
      "Sección de avisos económicos y servicios comunitarios de Paipote. Próximamente habilitada en uniendobarrios.cl.",
    ),
});

function Economicos() {
  return (
    <>
      <PageIntro
        label="AVISOS Y SERVICIOS LOCALES"
        title="SECCIÓN"
        accent="ECONÓMICOS"
        description="Estamos preparando un espacio comunitario claro y útil para difundir avisos, oficios y oportunidades en Paipote."
      />
      <div className="container page-content">
        <section className="construction-card" aria-label="Estado de la sección Económicos">
          <div className="construction-badge">
            <Construction size={18} />
            <span>EN CONSTRUCCIÓN</span>
          </div>
          <Eyebrow>PRÓXIMA HABILITACIÓN</Eyebrow>
          <h2>ESTA SECCIÓN ESTARÁ DISPONIBLE MUY PRONTO</h2>
          <p>
            Actualmente estamos trabajando en el diseño y las reglas de publicación de{" "}
            <strong>Económicos</strong> para que vecinas, vecinos y comercios de Paipote puedan
            compartir servicios, oficios y avisos locales de manera ordenada y segura.
          </p>
          <div className="construction-note">
            <Tag size={18} />
            <span>
              ¿Quieres reservar un espacio o consultarnos sobre la apertura de esta sección?
            </span>
          </div>
          <div className="construction-actions">
            <ContactButton message="Hola, quiero consultar por la próxima habilitación de la sección Económicos." />
            <Link to="/contacto" className="button-secondary">
              Ir a Contacto
              <ArrowUpRight size={18} />
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Mail, MapPin, ArrowUpRight, Instagram, Facebook, Youtube } from "lucide-react";
import { pageHead, site, contactSchema, whatsappUrl } from "@/lib/community";
import { submitContactForm } from "@/lib/cms";
import { PageIntro, ContactButton, WhatsAppIcon } from "@/components/community/site";

export const Route = createFileRoute("/contacto")({
  component: Contact,
  head: () =>
    pageHead(
      "Contacto",
      "Conversa con Uniendo Barrios. Participa, colabora o comparte tu idea para la comunidad de Paipote.",
    ),
});

function Contact() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: submitContactForm,
    onSuccess: (res) => {
      if (res.ok) {
        void queryClient.invalidateQueries({ queryKey: ["admin-content"] });
      }
    },
  });
  const [validationError, setValidationError] = useState<string | null>(null);
  const directWhatsapp = whatsappUrl(
    "Hola, les escribo desde la página de contacto de Uniendo Barrios.",
  );

  return (
    <>
      <PageIntro
        label="CADA IDEA COMIENZA CON UNA CONVERSACIÓN"
        title="¿"
        accent="HABLAMOS?"
        description="¿Una idea, una colaboración o ganas de participar? Nos encantaría conocerte."
      />
      <div className="container page-content contact-grid">
        <div className="contact-info">
          <h2>ENCONTRÉMONOS.</h2>
          <p>
            Somos una agrupación cultural comunitaria de Paipote. Escríbenos por WhatsApp, correo o
            el formulario y construyamos algo juntos.
          </p>
          <ContactButton
            size="lg"
            message="Hola, les escribo desde la web de Uniendo Barrios."
          />
          {directWhatsapp && (
            <a href={directWhatsapp} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon size={18} />
              WhatsApp: {site.whatsappDisplay}
            </a>
          )}
          <a href={`mailto:${site.email}`}>
            <Mail size={18} />
            {site.email}
          </a>
          <a
            href="https://www.google.com/maps/search/Paipote+Atacama+Chile"
            target="_blank"
            rel="noopener noreferrer"
          >
            <MapPin size={18} />
            {site.location}
          </a>
          <div className="contact-socials">
            <span>REDES SOCIALES</span>
            <div className="social-links dark">
              <a
                href={site.socials.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
              >
                <Instagram size={18} />
                Instagram
              </a>
              <a
                href={site.socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
              >
                <Facebook size={18} />
                Facebook
              </a>
              <a
                href={site.socials.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
              >
                <Youtube size={18} />
                YouTube
              </a>
            </div>
          </div>
          <iframe
            title="Mapa de Paipote"
            src="https://maps.google.com/maps?q=Paipote,Atacama,Chile&output=embed"
            loading="lazy"
          />
        </div>
        <div>
          {mutation.data?.ok ? (
            <div className="empty-note" role="status">
              <h2>¡GRACIAS POR ESCRIBIRNOS!</h2>
              <p>Tu mensaje quedó guardado para la agrupación. Te responderemos pronto.</p>
              <button
                className="button-secondary"
                style={{ marginTop: "20px" }}
                onClick={() => {
                  setValidationError(null);
                  mutation.reset();
                }}
              >
                Enviar otro mensaje
              </button>
            </div>
          ) : (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                setValidationError(null);
                const form = new FormData(e.currentTarget);
                const result = contactSchema.safeParse(Object.fromEntries(form));
                if (!result.success) {
                  setValidationError(
                    result.error.issues[0]?.message ?? "Revisa los campos del formulario.",
                  );
                  return;
                }
                mutation.mutate(result.data);
              }}
            >
              <h2 className="form-title">CUÉNTANOS TU IDEA</h2>
              <div className="form-grid">
                <label className="field">
                  Tu nombre
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={100}
                    placeholder="¿Cómo te llamas?"
                    autoComplete="name"
                  />
                </label>
                <label className="field">
                  Correo electrónico
                  <input
                    name="email"
                    type="email"
                    required
                    maxLength={255}
                    placeholder="tu@correo.cl"
                    autoComplete="email"
                  />
                </label>
                <label className="field full">
                  Motivo
                  <select name="reason" required defaultValue="">
                    <option value="" disabled>
                      Elige un motivo
                    </option>
                    <option>Reportaje en Emprendedores</option>
                    <option>Historia y memoria de Paipote</option>
                    <option>Noticias o difusión comunitaria</option>
                    <option>Sección Económicos</option>
                    <option>Colaborar con la agrupación</option>
                    <option>Consulta general</option>
                  </select>
                </label>
                <label className="field full">
                  Tu mensaje
                  <textarea
                    name="message"
                    required
                    minLength={10}
                    maxLength={5000}
                    placeholder="Cuéntanos cómo podemos encontrarnos…"
                  />
                </label>
                <label className="trap" aria-hidden="true">
                  No completar
                  <input name="trap" tabIndex={-1} autoComplete="off" />
                </label>
              </div>
              <p className="form-note">
                Usaremos tus datos solo para atender tu mensaje. No los publicaremos.
              </p>
              <button className="button-primary" disabled={mutation.isPending} type="submit">
                {mutation.isPending ? "Enviando…" : "Enviar mensaje"}
                <ArrowUpRight size={18} />
              </button>
              {validationError && (
                <p className="form-status form-error" role="alert">
                  {validationError}
                </p>
              )}
              {(mutation.isError || mutation.data?.ok === false) && (
                <p className="form-status form-error" role="alert">
                  {mutation.data?.error ??
                    "No pudimos guardar tu mensaje. Inténtalo nuevamente o escríbenos por Contacto Directo o correo."}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </>
  );
}

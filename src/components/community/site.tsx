import { Link, useRouterState } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, MapPin, Mail, Menu, X, MessageCircle, ArrowRight } from "lucide-react";
import logo from "@/assets/uniendo-barrios-logo.jpeg.asset.json";
import { nav, site, whatsappUrl } from "@/lib/community";

export function ContactButton({
  message = "Hola, quiero conocer más sobre Uniendo Barrios.",
  floating = false,
  label,
}: {
  message?: string;
  floating?: boolean;
  label?: string;
}) {
  const url = whatsappUrl(message);
  const text = label ?? (floating ? "WhatsApp" : "WhatsApp");
  return url ? (
    <a
      className={`contact-button ${floating ? "floating-contact" : ""}`}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${text} (${site.whatsappDisplay})`}
    >
      <MessageCircle size={18} />
      {text}
      {!floating && <ArrowUpRight size={16} />}
    </a>
  ) : (
    <Link to="/contacto" className={`contact-button ${floating ? "floating-contact" : ""}`}>
      <MessageCircle size={18} />
      {text}
      {!floating && <ArrowUpRight size={16} />}
    </Link>
  );
}

export function SiteShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);

  if (path.startsWith("/admin")) {
    return <>{children}</>;
  }

  const footerWhatsapp = whatsappUrl("Hola, quiero comunicarme con Uniendo Barrios.");

  return (
    <>
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <div className="topbar">
        <div className="container topbar-inner">
          <span>
            <MapPin size={13} /> Paipote, Atacama, Chile
          </span>
          <a href={`mailto:${site.email}`}>
            <Mail size={13} />
            {site.email}
          </a>
          <span className="topbar-motto">La cultura nos une. La comunidad nos mueve.</span>
        </div>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" aria-label="Uniendo Barrios · Inicio" className="brand">
            <img
              src={logo.url}
              width="66"
              height="66"
              alt="Agrupación Cultural Uniendo Barrios"
            />
          </Link>
          <nav className="desktop-nav" aria-label="Menú principal">
            {nav.map(([name, to]) => {
              const isActive = to === "/" ? path === "/" : path === to || path.startsWith(`${to}/`);
              return (
                <Link key={to} to={to} className={isActive ? "active" : ""}>
                  {name}
                </Link>
              );
            })}
          </nav>
          <div className="header-actions">
            <ContactButton />
            <button
              className="mobile-toggle"
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="mobile-nav" aria-label="Menú móvil">
            {nav.map(([name, to]) => (
              <Link key={to} to={to} onClick={() => setOpen(false)}>
                {name}
                <ArrowUpRight size={18} />
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main id="contenido">{children}</main>
      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <img
              src={logo.url}
              width="108"
              height="108"
              alt="Uniendo Barrios · Paipote"
              loading="lazy"
            />
            <p>
              Cultura, alegría y comunidad.
              <br />
              Desde Paipote, para todos nuestros barrios.
            </p>
          </div>
          <div>
            <h3>EXPLORA</h3>
            {nav.map(([name, to]) => (
              <Link key={to} to={to}>
                {name}
              </Link>
            ))}
          </div>
          <div>
            <h3>ENCONTRÉMONOS</h3>
            <span>
              <MapPin size={16} />
              Paipote, Atacama, Chile
            </span>
            <a href={`mailto:${site.email}`}>
              <Mail size={16} />
              {site.email}
            </a>
            {footerWhatsapp && (
              <a href={footerWhatsapp} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={16} />
                {site.whatsappDisplay}
              </a>
            )}
            <ContactButton label="Escribir por WhatsApp" />
          </div>
          <div>
            <h3>SOMOS COMUNIDAD</h3>
            <p>Un espacio para crear, compartir y mantener viva nuestra identidad.</p>
            <Link to="/historia" className="footer-story">
              Conoce nuestra historia <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getUTCFullYear()} Agrupación Cultural Uniendo Barrios.</span>
          <span>
            Hecho con cariño, desde Paipote. <span className="yellow-star">✳</span>
          </span>
        </div>
      </footer>
      <ContactButton floating />
    </>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="eyebrow">
      <span />
      {children}
    </div>
  );
}

export function PageIntro({
  label,
  title,
  accent,
  description,
}: {
  label: string;
  title: string;
  accent: string;
  description: string;
}) {
  return (
    <section className="page-intro container">
      <Eyebrow>{label}</Eyebrow>
      <h1>
        {title} <em>{accent}</em>
        <span className="heading-star">✳</span>
      </h1>
      <p>{description}</p>
    </section>
  );
}

export function SectionHeading({
  label,
  title,
  accent,
  to,
  linkText,
}: {
  label: string;
  title: string;
  accent: string;
  to?: "/eventos" | "/noticias" | "/historia" | "/colaboradores";
  linkText?: string;
}) {
  return (
    <div className="section-heading">
      <div>
        <Eyebrow>{label}</Eyebrow>
        <h2>
          {title} <em>{accent}</em>
        </h2>
      </div>
      {to && (
        <Link to={to} className="text-link">
          {linkText ?? "Ver todos"}
          <ArrowUpRight size={20} />
        </Link>
      )}
    </div>
  );
}

export function FinalCTA() {
  return (
    <section className="container final-cta">
      <div className="cta-star">✳</div>
      <div>
        <span>CADA GRAN IDEA COMIENZA CON UNA CONVERSACIÓN</span>
        <h2>¿HABLAMOS POR WHATSAPP?</h2>
        <p>¿Inscripciones, una colaboración o ganas de participar? Te respondemos rápido.</p>
      </div>
      <ContactButton label="Escribir ahora" />
      <ArrowRight className="cta-arrow" size={90} />
    </section>
  );
}

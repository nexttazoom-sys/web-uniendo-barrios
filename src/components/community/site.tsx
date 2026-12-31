import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  MapPin,
  Mail,
  Menu,
  X,
  ArrowRight,
  Instagram,
  Youtube,
  Facebook,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import { hasActiveAdminSession, onAdminAuthChange } from "@/lib/cms";
import { nav, site, whatsappUrl } from "@/lib/community";

export function WhatsAppIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.46 0 .1 5.36.1 11.96c0 2.1.55 4.16 1.6 5.97L0 24l6.24-1.64a11.9 11.9 0 0 0 5.82 1.48h.01c6.6 0 11.96-5.36 11.96-11.96 0-3.2-1.25-6.2-3.51-8.4Zm-8.46 18.34h-.01a9.9 9.9 0 0 1-5.05-1.38l-.36-.22-3.7.97.99-3.6-.24-.37a9.89 9.89 0 0 1-1.52-5.26c0-5.47 4.46-9.93 9.94-9.93 2.65 0 5.15 1.03 7.02 2.91a9.87 9.87 0 0 1 2.9 7.03c0 5.48-4.46 9.93-9.97 9.85Zm5.45-7.44c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.08-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.48-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.08 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

export function ContactButton({
  message = "Hola, quiero conocer más sobre Uniendo Barrios.",
  floating = false,
  compact = false,
  size = "default",
}: {
  message?: string;
  floating?: boolean;
  compact?: boolean;
  size?: "default" | "lg";
}) {
  const url = whatsappUrl(message);
  const classes = [
    "contact-button",
    floating ? "floating-contact" : "",
    compact ? "contact-button-compact" : "",
    size === "lg" ? "contact-button-lg" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return url ? (
    <a
      className={classes}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Contacto Directo por WhatsApp (${site.whatsappDisplay})`}
    >
      <WhatsAppIcon size={compact ? 16 : size === "lg" ? 22 : 18} />
      Contacto Directo
      {!floating && !compact && <ArrowUpRight size={16} />}
    </a>
  ) : (
    <Link to="/contacto" className={classes}>
      <WhatsAppIcon size={compact ? 16 : size === "lg" ? 22 : 18} />
      Contacto Directo
      {!floating && !compact && <ArrowUpRight size={16} />}
    </Link>
  );
}

export function Reveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -40px 0px", threshold: 0.08 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal ${visible ? "is-visible" : ""} ${className}`.trim()}>
      {children}
    </div>
  );
}

export function SiteShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    let mounted = true;
    const sync = () => {
      hasActiveAdminSession()
        .then((session) => {
          if (mounted) setIsLoggedIn(Boolean(session));
        })
        .catch(() => {
          if (mounted) setIsLoggedIn(false);
        });
    };
    sync();
    const unsub = onAdminAuthChange(sync);
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  if (path.startsWith("/admin")) {
    return <>{children}</>;
  }

  const footerWhatsapp = whatsappUrl("Hola, quiero comunicarme con Uniendo Barrios.");
  const primaryNav = nav.filter(([, to]) => to !== "/login");

  return (
    <>
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <div className="topbar">
        <div className="container topbar-inner">
          <span>
            <MapPin size={13} /> {site.location}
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
              src={site.logo}
              width="66"
              height="66"
              alt="Agrupación Cultural Uniendo Barrios"
            />
          </Link>
          <nav className="desktop-nav" aria-label="Menú principal">
            {primaryNav.map(([name, to]) => {
              const isActive = to === "/" ? path === "/" : path === to || path.startsWith(`${to}/`);
              return (
                <Link key={to} to={to} className={isActive ? "active" : ""}>
                  {name}
                </Link>
              );
            })}
            <Link
              to={isLoggedIn ? "/admin" : "/login"}
              className={`nav-login-link ${path === "/login" ? "active" : ""}`}
            >
              {isLoggedIn ? <ShieldCheck size={15} /> : <LogIn size={15} />}
              <span>{isLoggedIn ? "Panel Admin" : "Login"}</span>
            </Link>
          </nav>
          <div className="header-actions">
            <ContactButton compact />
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
            {primaryNav.map(([name, to]) => (
              <Link key={to} to={to} onClick={() => setOpen(false)}>
                {name}
                <ArrowUpRight size={18} />
              </Link>
            ))}
            <Link
              to={isLoggedIn ? "/admin" : "/login"}
              className="mobile-login-link"
              onClick={() => setOpen(false)}
            >
              {isLoggedIn ? "Panel Admin" : "Login"}
              {isLoggedIn ? <ShieldCheck size={18} /> : <LogIn size={18} />}
            </Link>
          </nav>
        )}
      </header>
      <main id="contenido">{children}</main>
      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <img
              src={site.logo}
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
            <div className="social-links" aria-label="Redes sociales">
              <a
                href={site.socials.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram de Uniendo Barrios"
              >
                <Instagram size={18} />
              </a>
              <a
                href={site.socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook de Uniendo Barrios"
              >
                <Facebook size={18} />
              </a>
              <a
                href={site.socials.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube de Uniendo Barrios"
              >
                <Youtube size={18} />
              </a>
            </div>
          </div>
          <div>
            <h3>SECCIONES</h3>
            {nav.map(([name, to]) => (
              <Link key={to} to={to === "/login" && isLoggedIn ? "/admin" : to}>
                {to === "/login" && isLoggedIn ? "Panel Admin" : name}
              </Link>
            ))}
          </div>
          <div>
            <h3>CONTACTO DIRECTO</h3>
            <span>
              <MapPin size={16} />
              {site.location}
            </span>
            <a href={`mailto:${site.email}`}>
              <Mail size={16} />
              {site.email}
            </a>
            {footerWhatsapp && (
              <a href={footerWhatsapp} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={16} />
                {site.whatsappDisplay}
              </a>
            )}
            <ContactButton />
          </div>
          <div>
            <h3>SOMOS COMUNIDAD</h3>
            <p>Un espacio para difundir nuestra memoria, noticias y emprendimientos de Paipote.</p>
            <Link to="/historia" className="footer-story">
              Conoce nuestra historia <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>
            © {new Date().getUTCFullYear()} {site.name}.
          </span>
          <span>
            Hecho con cariño, desde Paipote, Atacama. <span className="yellow-star">✳</span>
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
  to?: "/noticias" | "/historia" | "/emprendedores" | "/economicos" | "/contacto";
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
    <Reveal>
      <section className="container final-cta" aria-label="Bloque de contacto directo">
        <div className="cta-star">✳</div>
        <div>
          <span>CADA GRAN IDEA COMIENZA CON UNA CONVERSACIÓN</span>
          <h2>¿HABLAMOS?</h2>
          <p>
            Colaboraciones, difusión de emprendimientos, historias y consultas. Te respondemos
            rápido.
          </p>
        </div>
        <div className="cta-actions">
          <ContactButton size="lg" />
          <Link to="/contacto" className="button-secondary">
            Ir a Contacto
            <ArrowUpRight size={18} />
          </Link>
        </div>
        <ArrowRight className="cta-arrow" size={90} />
      </section>
    </Reveal>
  );
}

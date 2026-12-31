import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  MapPin,
  Heart,
  Music2,
} from "lucide-react";
import { contentQuery } from "@/lib/content-query";
import { bannerIsActive, pageHead, site } from "@/lib/community";
import { ContactButton, SectionHeading, FinalCTA, Reveal } from "@/components/community/site";
import { RecordCard } from "@/components/community/content";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  component: Home,
  head: () =>
    pageHead(
      "Cultura, alegría y comunidad",
      "Agrupación Cultural Uniendo Barrios en Paipote, Atacama. Historia, noticias, reportajes de emprendedores locales y comunidad.",
      site.defaultBanner,
    ),
});

function renderBannerHeading(title: string) {
  if (title.toLowerCase() === "rescatando la memoria de paipote") {
    return (
      <>
        Rescatando la <mark>memoria</mark> de{" "}
        <em>
          Paipote<span className="title-doodle">✳</span>
        </em>
      </>
    );
  }
  const words = title.trim().split(/\s+/);
  if (words.length <= 1) return title;
  const last = words.pop();
  return (
    <>
      {words.join(" ")}{" "}
      <em>
        {last}
        <span className="title-doodle">✳</span>
      </em>
    </>
  );
}

const ALLOWED_BANNER_ROUTES = [
  "/historia",
  "/noticias",
  "/emprendedores",
  "/economicos",
  "/contacto",
] as const;

type AllowedBannerRoute = (typeof ALLOWED_BANNER_ROUTES)[number];

function resolveBannerLink(raw?: string): AllowedBannerRoute {
  if (!raw) return "/historia";
  const match = ALLOWED_BANNER_ROUTES.find((r) => raw === r || raw.startsWith(`${r}/`));
  return match ?? "/historia";
}

function Home() {
  const { data } = useSuspenseQuery(contentQuery);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hovered, setHovered] = useState(false);
  const touch = useRef(0);

  const nowIso = new Date().toISOString();
  const activeBanners = data.banners.filter((b) => bannerIsActive(b, nowIso));
  const banners = activeBanners.length ? activeBanners : data.banners;
  const safeIndex = banners.length ? index % banners.length : 0;
  const banner = banners[safeIndex];
  const isMemoryBanner =
    safeIndex === 0 && (!banner || banner.title.toLowerCase().includes("memoria de paipote"));

  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing || hovered || banners.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % banners.length), 5000);
    return () => clearInterval(id);
  }, [playing, hovered, banners.length, safeIndex]);

  const move = (n: number) => {
    setPlaying(false);
    if (!banners.length) return;
    setIndex((i) => (i + n + banners.length) % banners.length);
  };

  const heroTitle = banner?.title || "Rescatando la memoria de Paipote";
  const heroBody =
    banner?.body ||
    "Conociendo y rescatando la memoria, la historia y la identidad de Paipote. Juntos reconociéndolos en la historia.";
  const whatsappMessage = banner
    ? `Hola, quiero información sobre: ${banner.title}.`
    : "Hola, quiero conocer más sobre Uniendo Barrios.";
  const secondaryLink = resolveBannerLink(banner?.link);
  const secondaryLabel =
    secondaryLink === "/historia"
      ? "Conoce nuestra historia"
      : secondaryLink === "/noticias"
        ? "Ver noticias"
        : secondaryLink === "/emprendedores"
          ? "Ver emprendedores"
          : "Ir a contacto";

  return (
    <>
      {/* 1) CARRUSEL DE BANNERS */}
      <section
        className="home-hero"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onTouchStart={(e) => {
          touch.current = e.changedTouches[0]?.clientX ?? 0;
        }}
        onTouchEnd={(e) => {
          const d = (e.changedTouches[0]?.clientX ?? 0) - touch.current;
          if (Math.abs(d) > 50) move(d > 0 ? -1 : 1);
        }}
        aria-label="Destacados de Uniendo Barrios"
      >
        <div className="container hero-grid">
          <div className="hero-copy" key={banner?.id ?? "fallback"}>
            <span className="hero-kicker">
              {banner?.emoji ? `${banner.emoji} ` : ""}
              {banner?.label || "ENCUENTRO COMUNITARIO"}
            </span>
            <h1>{renderBannerHeading(heroTitle)}</h1>
            <p>{heroBody}</p>
            {isMemoryBanner && (
              <div className="hero-meta">
                <span>
                  <MapPin size={15} />
                  Paipote, Atacama
                </span>
              </div>
            )}
            <div className="hero-buttons">
              <ContactButton message={whatsappMessage} />
              <Link to={secondaryLink} className="button-secondary">
                {secondaryLabel}
                <ArrowUpRight size={18} />
              </Link>
            </div>
            <div className="sponsor-caption">
              AUSPICIA:{" "}
              <strong>
                <span className="kinross-symbol">◇</span> KINROSS
              </strong>
            </div>
          </div>
          <div className="hero-art">
            <div className="organic-shape" />
            <div className="art-sparkle top">✳</div>
            <div className="floating-chip culture">
              <Music2 size={17} />
              Cultura que nos une
            </div>
            <div className="hero-photo">
              <img
                src={banner?.image || site.defaultAfiche}
                alt={
                  banner?.image
                    ? banner.title
                    : "Afiche comunitario de Uniendo Barrios en Paipote"
                }
                width="1472"
                height="1104"
                fetchPriority="high"
              />
              <div className="photo-caption">
                <span>DESDE PAIPOTE, CON EL CORAZÓN</span>
                <strong>
                  JUNTOS HACEMOS
                  <br />
                  HISTORIA.
                </strong>
                <span className="caption-star">✳</span>
              </div>
            </div>
            <div className="floating-chip community">
              <Heart size={16} />
              Somos comunidad
            </div>
            <span className="art-sparkle bottom">✦</span>
            <span className="hero-art-note">CULTURA · IDENTIDAD · ENCUENTRO</span>
          </div>
        </div>
        {banners.length > 0 && (
          <div className="container hero-controls">
            <div className="slide-progress">
              {banners.map((b, i) => (
                <button
                  key={b.id}
                  aria-label={`Ver destacado ${i + 1}`}
                  aria-current={safeIndex === i}
                  className={safeIndex === i ? "current" : ""}
                  onClick={() => {
                    setIndex(i);
                    setPlaying(false);
                  }}
                >
                  <span style={{ animationPlayState: playing && !hovered ? "running" : "paused" }} />
                </button>
              ))}
              <span>
                {String(safeIndex + 1).padStart(2, "0")}{" "}
                <i>/ {String(banners.length).padStart(2, "0")}</i>
              </span>
            </div>
            {banners.length > 1 && (
              <div className="carousel-buttons">
                <button aria-label="Destacado anterior" onClick={() => move(-1)}>
                  <ChevronLeft size={19} />
                </button>
                <button
                  aria-label={playing ? "Pausar destacados" : "Reproducir destacados"}
                  onClick={() => setPlaying(!playing)}
                >
                  {playing ? <Pause size={15} /> : <Play size={15} />}
                </button>
                <button aria-label="Destacado siguiente" onClick={() => move(1)}>
                  <ChevronRight size={19} />
                </button>
              </div>
            )}
            <span className="hero-bottom-note">
              UNIDOS POR LO QUE SOMOS <span>↘</span>
            </span>
          </div>
        )}
      </section>

      <div className="culture-ribbon" aria-hidden="true">
        <div>
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i}>
              CULTURA <b>★</b> ALEGRÍA <b>★</b> COMUNIDAD <b>★</b> PAIPOTE <b>★</b>{" "}
            </span>
          ))}
        </div>
      </div>

      {/* 2) COLABORADORES */}
      <Reveal>
        <section className="collaborator-strip container" aria-label="Nuestros colaboradores">
          <span>
            NUESTROS
            <br />
            <strong>COLABORADORES</strong>
          </span>
          <div className="partner-logos">
            {data.collaborators.map((c) => (
              <div key={c.id} className="partner-item">
                {c.image ? (
                  <img src={c.image} alt={c.title} width="140" height="70" loading="lazy" />
                ) : (
                  <span className={c.title === "Kinross" ? "kinross-wordmark" : "partner-wordmark"}>
                    {c.title === "Kinross" && <span>◇</span>}
                    {c.title}
                  </span>
                )}
              </div>
            ))}
          </div>
          <Link to="/contacto" className="text-link">
            Súmate como aliado <ArrowUpRight size={18} />
          </Link>
        </section>
      </Reveal>

      {/* 3) SECCIÓN DE NOTICIAS (conectada al mismo origen de datos que /noticias) */}
      <Reveal>
        <section className="section container" aria-label="Últimas noticias">
          <SectionHeading
            label="LO QUE PASA EN NUESTROS BARRIOS"
            title="NOTICIAS Y"
            accent="HISTORIAS"
            to="/noticias"
            linkText="Ver todas las noticias"
          />
          <div className="news-home-grid">
            {data.news.slice(0, 3).map((r) => (
              <RecordCard key={r.id} record={r} type="news" />
            ))}
            <div className="community-note">
              <span>LA VOZ DE NUESTRA COMUNIDAD</span>
              <h3>
                CADA BARRIO
                <br />
                TIENE UNA HISTORIA
                <br />
                QUE CONTAR.
              </h3>
              <p>
                Conoce las novedades, crónicas y personas que dan vida a Uniendo Barrios en
                Paipote.
              </p>
              <Link to="/noticias" className="text-link">
                Ir al blog de noticias <ArrowUpRight size={19} />
              </Link>
            </div>
          </div>
        </section>
      </Reveal>

      {/* 4) BLOQUE DE CONTACTO DIRECTO */}
      <FinalCTA />
    </>
  );
}

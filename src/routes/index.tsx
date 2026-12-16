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
  CalendarDays,
  Clock3,
  Heart,
  Music2,
} from "lucide-react";
import { contentQuery } from "@/lib/content-query";
import { bannerIsActive, dateLabel, pageHead, site } from "@/lib/community";
import photo from "@/assets/paipote-cultura.png.asset.json";
import { ContactButton, Eyebrow, SectionHeading, FinalCTA, Reveal } from "@/components/community/site";
import { RecordCard } from "@/components/community/content";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  component: Home,
  head: () =>
    pageHead(
      "Cultura, alegría y comunidad",
      "Agrupación Cultural Uniendo Barrios en Paipote, Atacama. Encuentros, historia, noticias, cursos y talleres para nuestra comunidad.",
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
  const featuredEvent = data.events[0];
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

  const secondaryLink =
    isMemoryBanner && featuredEvent?.slug
      ? `/eventos/${featuredEvent.slug}`
      : banner?.link && banner.link !== "/contacto"
        ? banner.link
        : "/eventos";

  return (
    <>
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
                  {featuredEvent?.location || "Centro Comunitario"}
                </span>
                <span>
                  <CalendarDays size={15} />
                  {featuredEvent?.event_date
                    ? dateLabel(featuredEvent.event_date)
                    : "Lunes 28 de diciembre de 2026"}
                </span>
                <span>
                  <Clock3 size={15} />
                  {featuredEvent?.event_time ? `${featuredEvent.event_time} horas` : "19 horas"}
                </span>
              </div>
            )}
            <div className="hero-buttons">
              <ContactButton message={whatsappMessage} />
              {secondaryLink.startsWith("/eventos/") && featuredEvent?.slug ? (
                <Link
                  to="/eventos/$slug"
                  params={{ slug: featuredEvent.slug }}
                  className="button-secondary"
                >
                  Conoce el encuentro
                  <ArrowUpRight size={18} />
                </Link>
              ) : (
                <Link to={secondaryLink as "/eventos"} className="button-secondary">
                  Ver actividades
                  <ArrowUpRight size={18} />
                </Link>
              )}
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
                src={banner?.image || photo.url}
                alt={
                  banner?.image
                    ? banner.title
                    : "Ilustración de una celebración cultural comunitaria en Atacama"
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

      <Reveal>
        <section className="collaborator-strip container">
          <span>
            NUESTROS
            <br />
            <strong>COLABORADORES</strong>
          </span>
          <div className="partner-logos">
            {data.collaborators.map((c) => (
              <Link to="/colaboradores" key={c.id}>
                {c.image ? (
                  <img src={c.image} alt={c.title} width="140" height="70" loading="lazy" />
                ) : (
                  <span className={c.title === "Kinross" ? "kinross-wordmark" : "partner-wordmark"}>
                    {c.title === "Kinross" && <span>◇</span>}
                    {c.title}
                  </span>
                )}
              </Link>
            ))}
          </div>
          <Link to="/colaboradores" className="text-link">
            Ver todos <ArrowUpRight size={18} />
          </Link>
        </section>
      </Reveal>

      <Reveal>
        <section className="section container intro-section">
          <div className="intro-mark">✳</div>
          <div>
            <Eyebrow>UNA AGRUPACIÓN, MUCHOS BARRIOS</Eyebrow>
            <h2>
              LA CULTURA NOS UNE.
              <br />
              LA <em>ALEGRÍA</em> NOS MUEVE.
            </h2>
          </div>
          <div className="intro-description">
            <p>
              Nacimos para volver a encontrarnos. Desde 2016, creamos espacios de cultura, identidad
              y entretención para nuestra comunidad de Paipote.
            </p>
            <Link to="/historia" className="text-link">
              Esta es nuestra historia <ArrowUpRight size={19} />
            </Link>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="events-section">
          <div className="container section">
            <SectionHeading
              label="HAY UN LUGAR PARA TI"
              title="NOS"
              accent="ENCONTRAMOS"
              to="/eventos"
              linkText="Todos los eventos"
            />
            <div className="cards-grid">
              {data.events.slice(0, 3).map((r) => (
                <RecordCard key={r.id} record={r} type="events" />
              ))}
              <Link to="/eventos" className="participate-card">
                <span className="participate-star">✳</span>
                <span>CULTURA EN MOVIMIENTO</span>
                <h3>
                  EL PRÓXIMO
                  <br />
                  ENCUENTRO
                  <br />
                  ES CONTIGO.
                </h3>
                <p>Descubre nuestras actividades y sé parte de lo que viene.</p>
                <span className="button-primary">
                  Explorar eventos <ArrowUpRight size={18} />
                </span>
              </Link>
              <Link to="/eventos" search={{ categoria: "talleres" }} className="workshop-card">
                <Music2 size={32} />
                <span>CURSOS Y TALLERES</span>
                <h3>
                  APRENDER.
                  <br />
                  CREAR.
                  <br />
                  <em>COMPARTIR.</em>
                </h3>
                <p>Consulta por las actividades y talleres de la comunidad.</p>
                <span className="text-link">
                  Ver cursos y talleres <ArrowUpRight size={18} />
                </span>
              </Link>
            </div>
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="section container">
          <SectionHeading
            label="LO QUE PASA EN NUESTROS BARRIOS"
            title="HISTORIAS QUE"
            accent="CONECTAN"
            to="/noticias"
            linkText="Todas las noticias"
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
                Conoce las novedades, iniciativas y personas que dan vida a Uniendo Barrios en
                Paipote.
              </p>
              <Link to="/noticias" className="text-link">
                Sigue nuestras historias <ArrowUpRight size={19} />
              </Link>
            </div>
          </div>
        </section>
      </Reveal>

      <FinalCTA />
    </>
  );
}

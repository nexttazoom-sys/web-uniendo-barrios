import { Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  MapPin,
  Clock3,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  X,
  Images,
  Share2,
} from "lucide-react";
import photo from "@/assets/paipote-cultura.png.asset.json";
import { type ContentRecord, dateLabel, youtubeId } from "@/lib/community";
import { ContactButton } from "./site";

export function RecordCard({
  record,
  type,
}: {
  record: ContentRecord;
  type: "events" | "news";
}) {
  const image = record.image || photo.url;
  const route = type === "events" ? "/eventos/$slug" : "/noticias/$slug";

  return (
    <article className="record-card">
      <Link to={route} params={{ slug: record.slug ?? "" }} className="card-image">
        <img
          src={image}
          alt={record.image ? record.title : "Ilustración de una celebración cultural comunitaria"}
          width="600"
          height="420"
          loading="lazy"
        />
        <span className="image-tag">{record.category ?? "Comunidad"}</span>
        <span className="card-open">
          <ArrowUpRight size={20} />
        </span>
      </Link>
      <div className="card-content">
        <span className="card-date">
          <CalendarDays size={15} />
          {dateLabel(record.event_date ?? record.publish_at)}
        </span>
        <h3>
          <Link to={route} params={{ slug: record.slug ?? "" }}>
            {record.title}
          </Link>
        </h3>
        {type === "events" ? (
          <div className="event-meta">
            {record.event_time && (
              <span>
                <Clock3 size={15} />
                {record.event_time} horas
              </span>
            )}
            <span>
              <MapPin size={15} />
              {record.location || "Paipote"}
            </span>
          </div>
        ) : (
          <p>
            {record.body && record.body.length > 140
              ? `${record.body.slice(0, 140)}…`
              : (record.body ?? "")}
          </p>
        )}
        <Link className="card-link" to={route} params={{ slug: record.slug ?? "" }}>
          {type === "events" ? "Conoce el encuentro" : "Leer noticia"}
          <ArrowUpRight size={18} />
        </Link>
      </div>
    </article>
  );
}

export function Gallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [full, setFull] = useState(false);

  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing || images.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % images.length), 5000);
    return () => clearInterval(id);
  }, [playing, images.length]);

  useEffect(() => {
    if (!full) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [full]);

  if (!images.length) return null;

  const safeIndex = index % images.length;
  const shift = (n: number) => {
    setPlaying(false);
    setIndex((i) => (i + n + images.length) % images.length);
  };

  return (
    <div className="gallery">
      <button className="gallery-main" aria-label="Ampliar fotografía" onClick={() => setFull(true)}>
        <img
          src={images[safeIndex]}
          alt={`${title}, fotografía ${safeIndex + 1}`}
          width="1000"
          height="660"
        />
      </button>
      {images.length > 1 && (
        <>
          <div className="gallery-controls">
            <button aria-label="Fotografía anterior" onClick={() => shift(-1)}>
              <ChevronLeft />
            </button>
            <span>
              <Images size={16} />
              {safeIndex + 1} / {images.length}
            </span>
            <button
              aria-label={playing ? "Pausar fotografías" : "Reproducir fotografías"}
              onClick={() => setPlaying(!playing)}
            >
              {playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button aria-label="Fotografía siguiente" onClick={() => shift(1)}>
              <ChevronRight />
            </button>
          </div>
          <div className="thumbnails">
            {images.map((src, i) => (
              <button
                key={src + i}
                aria-label={`Ver fotografía ${i + 1}`}
                className={i === safeIndex ? "selected" : ""}
                onClick={() => {
                  setPlaying(false);
                  setIndex(i);
                }}
              >
                <img src={src} alt="" width="96" height="64" loading="lazy" />
              </button>
            ))}
          </div>
        </>
      )}
      {full && (
        <div role="dialog" aria-modal="true" aria-label="Fotografía ampliada" className="media-modal">
          <button autoFocus aria-label="Cerrar fotografía" onClick={() => setFull(false)}>
            <X />
          </button>
          <img src={images[safeIndex]} alt={title} />
        </div>
      )}
    </div>
  );
}

export function VideoPlayer({ url, title }: { url: string; title: string }) {
  const id = youtubeId(url);
  return id ? (
    <iframe
      className="youtube-player"
      src={`https://www.youtube-nocookie.com/embed/${id}`}
      title={title}
      loading="lazy"
      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  ) : (
    <p className="empty-note">El video estará disponible próximamente.</p>
  );
}

export function Detail({
  record,
  type,
  related,
}: {
  record: ContentRecord;
  type: "events" | "news";
  related: ContentRecord[];
}) {
  const [shared, setShared] = useState(false);

  const galleryImages = record.gallery?.length
    ? record.gallery
    : record.image
      ? [record.image]
      : [photo.url];

  return (
    <div className="container detail">
      <Link to={type === "events" ? "/eventos" : "/noticias"} className="text-link">
        <ChevronLeft size={18} />
        Volver a {type === "events" ? "eventos" : "noticias"}
      </Link>
      <div className="detail-grid">
        <article>
          <div className="detail-category">{record.category || "Comunidad"}</div>
          <h1>{record.title}</h1>
          <span className="card-date">
            <CalendarDays size={16} />
            {dateLabel(record.event_date ?? record.publish_at)}
          </span>
          <Gallery title={record.title} images={galleryImages} />
          {!record.image && !record.gallery?.length && (
            <small className="illustration-note">
              Imagen ilustrativa. No corresponde a fotografías del encuentro.
            </small>
          )}
          <div className="rich-body">
            {record.body?.split("\n").map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
          {record.youtube_url && <VideoPlayer url={record.youtube_url} title={record.title} />}
          <button
            className="button-secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                setShared(true);
                setTimeout(() => setShared(false), 3000);
              } catch {
                // Ignore clipboard errors in restricted contexts
              }
            }}
          >
            <Share2 size={18} />
            {shared ? "Enlace copiado" : "Compartir publicación"}
          </button>
        </article>
        <aside className="detail-aside">
          <h3>{type === "events" ? "NOS ENCONTRAMOS" : "SOMOS COMUNIDAD"}</h3>
          {type === "events" && (
            <>
              <p>
                <CalendarDays size={18} />
                {dateLabel(record.event_date ?? record.publish_at)}
              </p>
              {record.event_time && (
                <p>
                  <Clock3 size={18} />
                  {record.event_time} horas
                </p>
              )}
              <p>
                <MapPin size={18} />
                {record.location || "Paipote"}
              </p>
              <iframe
                title="Ubicación en Paipote"
                src={`https://maps.google.com/maps?q=${encodeURIComponent(
                  record.location || "Paipote, Chile",
                )}&output=embed`}
                loading="lazy"
              />
              <h4>AUSPICIA</h4>
              <strong>{record.sponsors || "Uniendo Barrios"}</strong>
            </>
          )}
          <p>Comparte, participa y sé parte de nuestra comunidad.</p>
          <ContactButton
            label="Consultar por WhatsApp"
            message={`Hola, quiero información sobre ${record.title}.`}
          />
        </aside>
      </div>
      {related.length > 0 && (
        <section className="section">
          <h2>
            MÁS <em>{type === "events" ? "ENCUENTROS" : "NOTICIAS"}</em>
          </h2>
          <div className="cards-grid">
            {related.slice(0, 3).map((r) => (
              <RecordCard key={r.id} record={r} type={type} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

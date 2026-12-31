import { Link } from "@tanstack/react-router";
import { useState, useEffect, type ReactNode } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  X,
  Images,
  Share2,
  Camera,
  Facebook,
  ExternalLink,
  Youtube,
} from "lucide-react";
import { type ContentRecord, dateLabel, site, youtubeId, youtubeWatchUrl } from "@/lib/community";
import { ContactButton, WhatsAppIcon } from "./site";

function renderInlineFormatting(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(<strong key={`b-${key++}`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={`i-${key++}`}>{token.slice(1, -1)}</em>);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function RichBody({ text }: { text?: string | undefined }) {
  if (!text?.trim()) return null;

  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (idx: number) => {
    if (!listItems.length) return;
    blocks.push(
      <ul key={`ul-${idx}`} className="rich-list">
        {listItems.map((item, j) => (
          <li key={j}>{renderInlineFormatting(item)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.slice(2).trim());
      return;
    }
    flushList(idx);
    if (line.startsWith("### ")) {
      blocks.push(<h4 key={`h4-${idx}`}>{renderInlineFormatting(line.slice(4))}</h4>);
    } else if (line.startsWith("## ")) {
      blocks.push(<h3 key={`h3-${idx}`}>{renderInlineFormatting(line.slice(3))}</h3>);
    } else {
      blocks.push(<p key={`p-${idx}`}>{renderInlineFormatting(line)}</p>);
    }
  });
  flushList(lines.length);

  return <div className="rich-body">{blocks}</div>;
}

export function VideoPlayer({ url, title }: { url: string; title: string }) {
  const [failed, setFailed] = useState(false);
  const id = youtubeId(url);
  const watchUrl = youtubeWatchUrl(url);

  if (!id || failed) {
    return (
      <div className="video-fallback" role="region" aria-label={`Video: ${title}`}>
        <Youtube size={34} />
        <p>
          {id
            ? "No pudimos cargar el reproductor integrado en este navegador."
            : "El enlace de video no está disponible para reproducción integrada."}
        </p>
        {watchUrl && (
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="button-secondary"
          >
            Ver video en YouTube
            <ExternalLink size={16} />
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="video-embed-box">
      <iframe
        className="youtube-player"
        src={`https://www.youtube-nocookie.com/embed/${id}?rel=0`}
        title={title}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        onError={() => setFailed(true)}
      />
      {watchUrl && (
        <a
          className="video-external-link"
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Youtube size={15} />
          ¿No carga el video? Ábrelo directamente en YouTube
          <ExternalLink size={14} />
        </a>
      )}
    </div>
  );
}

export function RecordCard({
  record,
  type,
}: {
  record: ContentRecord;
  type: "news" | "entrepreneurs";
}) {
  const route = type === "entrepreneurs" ? "/emprendedores/$slug" : "/noticias/$slug";
  const slug = record.slug ?? "";

  if (type === "entrepreneurs") {
    return (
      <article className="record-card entrepreneur-card">
        <div className="entrepreneur-video-wrap">
          <VideoPlayer url={record.youtube_url ?? ""} title={record.title} />
        </div>
        <div className="card-content">
          <div className="entrepreneur-card-meta">
            <span className="image-tag inline-tag">{record.category || "Emprendimiento local"}</span>
            <span className="card-date">
              <CalendarDays size={15} />
              {dateLabel(record.publish_at)}
            </span>
          </div>
          <h3>
            <Link to={route} params={{ slug }}>
              {record.title}
            </Link>
          </h3>
          <p>
            {record.body && record.body.length > 170
              ? `${record.body.slice(0, 170)}…`
              : (record.body ?? "")}
          </p>
          <div className="card-footer-actions">
            <Link className="card-link" to={route} params={{ slug }}>
              Ver reportaje completo
              <ArrowUpRight size={18} />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  const image = record.image || site.defaultAfiche;
  const allPhotos = Array.from(
    new Set([record.image, ...(record.gallery ?? [])].filter(Boolean)),
  );
  const photoCount = allPhotos.length;

  return (
    <article className="record-card">
      <Link to={route} params={{ slug }} className="card-image">
        <img
          src={image}
          alt={record.image ? record.title : "Ilustración comunitaria de Uniendo Barrios"}
          width="600"
          height="420"
          loading="lazy"
        />
        <span className="image-tag">{record.category ?? "Comunidad"}</span>
        {photoCount > 0 && (
          <span className="photo-count-badge" aria-label={`${photoCount} fotografías`}>
            <Camera size={13} />
            {photoCount} {photoCount === 1 ? "foto" : "fotos"}
          </span>
        )}
        <span className="card-open">
          <ArrowUpRight size={20} />
        </span>
      </Link>
      <div className="card-content">
        <span className="card-date">
          <CalendarDays size={15} />
          {dateLabel(record.publish_at)}
        </span>
        <h3>
          <Link to={route} params={{ slug }}>
            {record.title}
          </Link>
        </h3>
        <p>
          {record.body && record.body.length > 140
            ? `${record.body.slice(0, 140)}…`
            : (record.body ?? "")}
        </p>
        <div className="card-footer-actions">
          <Link className="card-link" to={route} params={{ slug }}>
            Leer noticia
            <ArrowUpRight size={18} />
          </Link>
        </div>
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
      if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + images.length) % images.length);
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % images.length);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [full, images.length]);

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
          {images.length > 1 && (
            <button
              className="modal-nav prev"
              aria-label="Fotografía anterior"
              onClick={() => shift(-1)}
            >
              <ChevronLeft size={24} />
            </button>
          )}
          <img src={images[safeIndex]} alt={`${title}, fotografía ${safeIndex + 1}`} />
          {images.length > 1 && (
            <button
              className="modal-nav next"
              aria-label="Fotografía siguiente"
              onClick={() => shift(1)}
            >
              <ChevronRight size={24} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Detail({
  record,
  type,
  related,
}: {
  record: ContentRecord;
  type: "news" | "entrepreneurs";
  related: ContentRecord[];
}) {
  const [shared, setShared] = useState(false);
  const [currentUrl, setCurrentUrl] = useState("");

  useEffect(() => {
    setCurrentUrl(window.location.href);
  }, []);

  const combinedImages = Array.from(
    new Set([record.image, ...(record.gallery ?? [])].filter(Boolean)),
  ).slice(0, 10);
  const galleryImages = combinedImages.length ? combinedImages : [site.defaultAfiche];

  const shareText = `${record.title} · Uniendo Barrios – Paipote`;
  const whatsappShareUrl = currentUrl
    ? `https://wa.me/?text=${encodeURIComponent(`${shareText} ${currentUrl}`)}`
    : null;
  const facebookShareUrl = currentUrl
    ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentUrl)}`
    : null;

  const backRoute = type === "entrepreneurs" ? "/emprendedores" : "/noticias";
  const backLabel = type === "entrepreneurs" ? "emprendedores" : "noticias";

  return (
    <div className="container detail">
      <Link to={backRoute} className="text-link">
        <ChevronLeft size={18} />
        Volver a {backLabel}
      </Link>
      <div className="detail-grid">
        <article>
          <div className="detail-category">
            {record.category || (type === "entrepreneurs" ? "Emprendimiento local" : "Comunidad")}
          </div>
          <h1>{record.title}</h1>
          <span className="card-date">
            <CalendarDays size={16} />
            {dateLabel(record.publish_at)}
          </span>
          {type === "entrepreneurs" ? (
            <>
              <div style={{ margin: "24px 0" }}>
                <VideoPlayer url={record.youtube_url ?? ""} title={record.title} />
              </div>
              {record.image && <Gallery title={record.title} images={[record.image]} />}
              <RichBody text={record.body} />
            </>
          ) : (
            <>
              <Gallery title={record.title} images={galleryImages} />
              {!combinedImages.length && (
                <small className="illustration-note">
                  Imagen ilustrativa de la comunidad Uniendo Barrios.
                </small>
              )}
              <RichBody text={record.body} />
              {record.youtube_url && <VideoPlayer url={record.youtube_url} title={record.title} />}
            </>
          )}
          <div className="share-row" aria-label="Compartir publicación">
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
              <Share2 size={17} />
              {shared ? "Enlace copiado" : "Copiar enlace"}
            </button>
            {whatsappShareUrl && (
              <a
                className="button-secondary"
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon size={17} />
                Compartir en WhatsApp
              </a>
            )}
            {facebookShareUrl && (
              <a
                className="button-secondary"
                href={facebookShareUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Facebook size={17} />
                Facebook
              </a>
            )}
          </div>
        </article>
        <aside className="detail-aside">
          <h3>{type === "entrepreneurs" ? "APOYA LO LOCAL" : "SOMOS COMUNIDAD"}</h3>
          <p>
            {type === "entrepreneurs"
              ? "¿Tienes un emprendimiento o proyecto en Paipote y quieres aparecer en nuestros reportajes?"
              : "Comparte, participa y sé parte de nuestra comunidad en Paipote."}
          </p>
          <ContactButton
            message={
              type === "entrepreneurs"
                ? `Hola, vi el reportaje "${record.title}" y quiero contactar con Uniendo Barrios.`
                : `Hola, quiero información sobre ${record.title}.`
            }
          />
        </aside>
      </div>
      {related.length > 0 && (
        <section className="section">
          <h2>
            MÁS <em>{type === "entrepreneurs" ? "REPORTAJES" : "NOTICIAS"}</em>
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

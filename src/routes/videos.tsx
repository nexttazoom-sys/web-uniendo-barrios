import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Play, X, ArrowUpRight } from "lucide-react";
import { contentQuery } from "@/lib/content-query";
import { pageHead, site } from "@/lib/community";
import { PageIntro, FinalCTA } from "@/components/community/site";
import { VideoPlayer } from "@/components/community/content";

export const Route = createFileRoute("/videos")({
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  component: Videos,
  head: () =>
    pageHead("Videos de Uniendo Barrios", "Encuentros y momentos de nuestra comunidad en video."),
});

function Videos() {
  const { data } = useSuspenseQuery(contentQuery);
  const [selected, setSelected] = useState<string | null>(null);
  const featured = data.videos[0];

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const selectedVideo = data.videos.find((r) => r.id === selected);

  return (
    <>
      <PageIntro
        label="NUESTRA COMUNIDAD EN MOVIMIENTO"
        title="MOMENTOS QUE"
        accent="SE VIVEN"
        description="Revive nuestros encuentros y conoce las historias que dan vida a Uniendo Barrios."
      />
      <div className="container page-content">
        {featured ? (
          <>
            <h2>{featured.title}</h2>
            <VideoPlayer url={featured.youtube_url ?? ""} title={featured.title} />
            {data.videos.length > 1 && (
              <div className="cards-grid">
                {data.videos.slice(1).map((r) => (
                  <article className="video-card" key={r.id}>
                    <button
                      aria-label={`Reproducir ${r.title}`}
                      onClick={() => setSelected(r.id)}
                    >
                      <Play size={45} />
                    </button>
                    <h3>{r.title}</h3>
                    <p>{r.body}</p>
                  </article>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="empty-note">
            <Play size={40} style={{ margin: "0 auto 16px", color: "var(--lime)" }} />
            <h2>PRONTO, MÁS HISTORIAS EN VIDEO.</h2>
            <p>Estamos preparando nuestros videos comunitarios. Vuelve a visitarnos.</p>
          </div>
        )}
        {site.socials.youtube && (
          <div style={{ marginTop: "28px" }}>
            <a
              className="button-primary"
              href={site.socials.youtube}
              target="_blank"
              rel="noopener noreferrer"
            >
              Ir al canal de YouTube
              <ArrowUpRight size={18} />
            </a>
          </div>
        )}
      </div>
      {selectedVideo && (
        <div
          className="media-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Reproducir video"
        >
          <button autoFocus aria-label="Cerrar video" onClick={() => setSelected(null)}>
            <X />
          </button>
          <VideoPlayer url={selectedVideo.youtube_url ?? ""} title={selectedVideo.title} />
        </div>
      )}
      <FinalCTA />
    </>
  );
}

import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  Clock3,
  Facebook,
  Flag,
  MapPin,
  Share2,
  Star,
  User,
} from "lucide-react";
import {
  economicAdWhatsAppUrl,
  fetchEconomicAdById,
  formatCLP,
} from "@/lib/economicos";
import { dateLabel, pageHead } from "@/lib/community";
import { Gallery, RichBody } from "@/components/community/content";
import { WhatsAppIcon } from "@/components/community/site";
import {
  CategoryIcon,
  EconomicAdCard,
  ReportAdModal,
} from "@/components/community/economicos";

export const Route = createFileRoute("/economicos/$id")({
  loader: async ({ params }) => {
    const res = await fetchEconomicAdById(params.id);
    if (!res.ad) throw notFound();
    return {
      ad: res.ad,
      categories: res.categories,
      related: res.related,
    };
  },
  component: EconomicAdDetail,
  notFoundComponent: () => (
    <div className="container page-intro">
      <h1>AVISO NO ENCONTRADO</h1>
      <p>Este aviso económico fue pausado, eliminado o ya venció.</p>
      <div style={{ marginTop: "20px" }}>
        <Link to="/economicos" className="button-primary">
          Volver a Los Económicos
        </Link>
      </div>
    </div>
  ),
  head: ({ loaderData }) =>
    pageHead(
      loaderData?.ad.title ?? "Aviso Económico",
      loaderData?.ad.description.slice(0, 155) ??
        "Clasificados locales de Estación Paipote, Copiapó y Tierra Amarilla.",
      loaderData?.ad.images[0],
    ),
});

function EconomicAdDetail() {
  const { ad, categories, related } = Route.useLoaderData();
  const [shared, setShared] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [currentUrl, setCurrentUrl] = useState("");

  useEffect(() => {
    setCurrentUrl(window.location.href);
  }, []);

  const catById = new Map(categories.map((c) => [c.id, c]));
  const category = catById.get(ad.category_id);
  const waContactUrl = economicAdWhatsAppUrl(ad);

  const shareText = `${ad.title} (${formatCLP(ad.price)}) · Los Económicos de Uniendo Barrios`;
  const waShareUrl = currentUrl
    ? `https://wa.me/?text=${encodeURIComponent(`${shareText} ${currentUrl}`)}`
    : null;
  const fbShareUrl = currentUrl
    ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentUrl)}`
    : null;

  return (
    <div className="container detail">
      <Link to="/economicos" className="text-link">
        <ChevronLeft size={18} />
        Volver a Los Económicos
      </Link>

      <div className="detail-grid">
        <article>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
            <span className="detail-category">
              <CategoryIcon name={category?.icon} size={13} />{" "}
              {category?.name ?? "Clasificado"}
            </span>
            {ad.is_featured && (
              <span className="eco-featured-pill static">
                <Star size={12} fill="currentColor" />
                DESTACADO UNIENDO BARRIOS
              </span>
            )}
          </div>

          <h1>{ad.title}</h1>

          <div className="eco-detail-meta-strip">
            <strong className="eco-detail-price">{formatCLP(ad.price)}</strong>
            <span>
              <MapPin size={16} />
              {ad.sector}
            </span>
            <span>
              <CalendarDays size={16} />
              Publicado el {dateLabel(ad.created_at)}
            </span>
          </div>

          {ad.images.length > 0 ? (
            <Gallery images={ad.images} title={ad.title} />
          ) : (
            <div className="eco-detail-no-photo">
              <CategoryIcon name={category?.icon} size={44} />
              <span>Este aviso fue publicado sin fotografías.</span>
            </div>
          )}

          <div style={{ marginTop: "24px" }}>
            <RichBody text={ad.description} />
          </div>

          <div className="share-row" aria-label="Compartir o reportar aviso">
            <button
              type="button"
              className="button-secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.href);
                  setShared(true);
                  setTimeout(() => setShared(false), 3000);
                } catch {
                  // Ignore clipboard restrictions
                }
              }}
            >
              <Share2 size={17} />
              {shared ? "Enlace copiado" : "Copiar enlace"}
            </button>
            {waShareUrl && (
              <a
                className="button-secondary"
                href={waShareUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon size={17} />
                Compartir en WhatsApp
              </a>
            )}
            {fbShareUrl && (
              <a
                className="button-secondary"
                href={fbShareUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Facebook size={17} />
                Facebook
              </a>
            )}
            <button
              type="button"
              className="eco-report-btn"
              onClick={() => setReportOpen(true)}
            >
              <Flag size={16} />
              Reportar aviso
            </button>
          </div>
        </article>

        <aside className="detail-aside eco-detail-aside">
          <h3>DATOS DEL ANUNCIANTE</h3>
          <div className="eco-author-box">
            {ad.author_avatar ? (
              <img src={ad.author_avatar} alt={ad.author_name ?? "Anunciante"} width="48" height="48" />
            ) : (
              <div className="eco-author-fallback">
                <User size={22} />
              </div>
            )}
            <div>
              <strong>{ad.author_name ?? "Vecino de la comunidad"}</strong>
              <span>{ad.sector}</span>
            </div>
          </div>

          <p>
            <MapPin size={17} />
            Sector: <strong>{ad.sector}</strong>
          </p>
          <p>
            <Clock3 size={17} />
            Vigente hasta: {dateLabel(ad.expires_at)}
          </p>

          <a
            href={waContactUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="eco-whatsapp-btn eco-whatsapp-lg"
          >
            <WhatsAppIcon size={20} />
            Contactar por WhatsApp
          </a>

          <small className="eco-safety-tip">
            Recomendación comunitaria: coordina entregas en lugares seguros y verifica el producto o
            servicio antes de transferir dinero.
          </small>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="section">
          <h2>
            MÁS AVISOS EN <em>{category?.name.toUpperCase() ?? "ESTA CATEGORÍA"}</em>
          </h2>
          <div className="eco-ads-grid">
            {related.map((item) => (
              <EconomicAdCard
                key={item.id}
                ad={item}
                {...(catById.get(item.category_id)
                  ? { category: catById.get(item.category_id)! }
                  : {})}
              />
            ))}
          </div>
        </section>
      )}

      <ReportAdModal
        open={reportOpen}
        adId={ad.id}
        adTitle={ad.title}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}

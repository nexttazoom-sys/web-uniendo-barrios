import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CalendarDays,
  Car,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Home,
  MapPin,
  PawPrint,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Store,
  Tag,
  Trash2,
  Upload,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import {
  ECONOMIC_SECTORS,
  adminDeleteEconomicAd,
  adminDeleteEconomicCategory,
  adminDismissEconomicReport,
  adminModerateEconomicAd,
  adminSaveEconomicCategory,
  deleteUserEconomicAd,
  economicAdFormSchema,
  economicAdWhatsAppUrl,
  fetchAdminEconomicos,
  formatCLP,
  isGoogleAuthAvailable,
  reportEconomicAd,
  saveUserEconomicAd,
  signInWithGmail,
  updateUserAdStatus,
  uploadEconomicAdImage,
  type EconomicAd,
  type EconomicAdStatus,
  type EconomicCategory,
  type EconomicSector,
  type EconomicUserProfile,
} from "@/lib/economicos";
import { dateLabel, dateTimeLabel } from "@/lib/community";
import { WhatsAppIcon } from "./site";

export const AVAILABLE_CATEGORY_ICONS = [
  { id: "car", label: "Auto / Vehículos" },
  { id: "home", label: "Casa / Propiedades" },
  { id: "briefcase", label: "Maletín / Empleos" },
  { id: "wrench", label: "Herramienta / Servicios" },
  { id: "shopping-bag", label: "Bolsa / Compra y Venta" },
  { id: "store", label: "Tienda / Emprendimientos" },
  { id: "paw-print", label: "Huella / Mascotas" },
  { id: "tag", label: "Etiqueta / Otros" },
] as const;

export function CategoryIcon({ name, size = 18 }: { name?: string | undefined; size?: number }) {
  switch (name) {
    case "car":
      return <Car size={size} />;
    case "home":
      return <Home size={size} />;
    case "briefcase":
      return <Briefcase size={size} />;
    case "wrench":
      return <Wrench size={size} />;
    case "shopping-bag":
      return <ShoppingBag size={size} />;
    case "store":
      return <Store size={size} />;
    case "paw-print":
      return <PawPrint size={size} />;
    default:
      return <Tag size={size} />;
  }
}

export function GoogleGIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

export function statusBadgeLabel(status: EconomicAdStatus): string {
  switch (status) {
    case "aprobado":
      return "Publicado";
    case "pendiente":
      return "Pendiente";
    case "pausado":
      return "Pausado";
    case "rechazado":
      return "Rechazado";
  }
}

export function GmailLoginModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const googleReady = isGoogleAuthAvailable();

  if (!open) return null;

  async function handleGoogleLogin() {
    setError(null);
    setLoading(true);
    try {
      const res = await signInWithGmail("/economicos");
      if (!res.ok) {
        setError(res.error ?? "No pudimos iniciar sesión con Google.");
        setLoading(false);
      }
    } catch {
      setError("No pudimos conectar con Google en este momento.");
      setLoading(false);
    }
  }

  return (
    <div
      className="eco-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Ingresar con Gmail para publicar"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="eco-modal-card">
        <button type="button" className="eco-modal-close" aria-label="Cerrar" onClick={onClose}>
          <X size={20} />
        </button>
        <span className="eco-kicker">LOS ECONÓMICOS · PUBLICA GRATIS</span>
        <h2>INGRESA CON TU CUENTA GMAIL</h2>
        <p>
          Para mantener un espacio seguro para Estación Paipote, Copiapó y Tierra Amarilla, solo
          necesitas iniciar sesión en un clic con tu cuenta de Google (Gmail).
        </p>

        <button
          type="button"
          className="eco-google-btn"
          disabled={loading}
          onClick={() => void handleGoogleLogin()}
        >
          <GoogleGIcon size={22} />
          <span>{loading ? "Conectando con Google…" : "Continuar con Google (Gmail)"}</span>
        </button>

        {!googleReady && (
          <div className="eco-modal-notice" role="note">
            <AlertTriangle size={18} />
            <span>
              <strong>Supabase OAuth pendiente de activar:</strong> conecta{" "}
              <code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> y Google
              OAuth en tu proyecto de Supabase para habilitar el registro en vivo de vecinos.
            </span>
          </div>
        )}

        {error && (
          <p className="form-status form-error" role="alert">
            {error}
          </p>
        )}

        <small className="eco-modal-footnote">
          Nunca publicaremos tu correo. Solo usaremos tu nombre para identificar tus avisos en{" "}
          <strong>Mis Avisos</strong>.
        </small>
      </div>
    </div>
  );
}

export function EconomicAdCard({
  ad,
  category,
  featuredLayout = false,
}: {
  ad: EconomicAd;
  category?: EconomicCategory;
  featuredLayout?: boolean;
}) {
  const cover = ad.images[0];
  const waUrl = economicAdWhatsAppUrl(ad);

  return (
    <article className={`eco-ad-card ${featuredLayout || ad.is_featured ? "is-featured" : ""}`}>
      <Link to="/economicos/$id" params={{ id: ad.id }} className="eco-ad-media">
        {cover ? (
          <img src={cover} alt={ad.title} width="600" height="400" loading="lazy" />
        ) : (
          <div className="eco-ad-placeholder" aria-hidden="true">
            <CategoryIcon name={category?.icon} size={38} />
            <span>{category?.name ?? "Clasificado local"}</span>
          </div>
        )}
        <span className="eco-cat-pill">
          <CategoryIcon name={category?.icon} size={13} />
          {category?.name ?? "Otros"}
        </span>
        {ad.is_featured && (
          <span className="eco-featured-pill">
            <Star size={12} fill="currentColor" />
            DESTACADO
          </span>
        )}
      </Link>

      <div className="eco-ad-body">
        <div className="eco-ad-price-row">
          <strong className={`eco-price ${ad.price === null ? "is-negotiable" : ""}`}>
            {formatCLP(ad.price)}
          </strong>
          <span className="eco-sector-tag">
            <MapPin size={13} />
            {ad.sector}
          </span>
        </div>

        <h3>
          <Link to="/economicos/$id" params={{ id: ad.id }}>
            {ad.title}
          </Link>
        </h3>

        <p className="eco-ad-excerpt">
          {ad.description.length > 110 ? `${ad.description.slice(0, 110)}…` : ad.description}
        </p>

        <div className="eco-ad-meta">
          <span>
            <CalendarDays size={13} />
            {dateLabel(ad.created_at)}
          </span>
          <Link to="/economicos/$id" params={{ id: ad.id }} className="eco-detail-link">
            Ver detalle <ArrowUpRight size={15} />
          </Link>
        </div>

        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="eco-whatsapp-btn"
          aria-label={`Contactar por WhatsApp sobre ${ad.title}`}
        >
          <WhatsAppIcon size={17} />
          Contactar por WhatsApp
        </a>
      </div>
    </article>
  );
}

export function EconomicAdFormModal({
  open,
  categories,
  userId,
  initialAd,
  asAdmin = false,
  onClose,
  onSaved,
}: {
  open: boolean;
  categories: EconomicCategory[];
  userId: string;
  initialAd?: EconomicAd;
  asAdmin?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [categoryId, setCategoryId] = useState(
    initialAd?.category_id ?? categories[0]?.id ?? "",
  );
  const [title, setTitle] = useState(initialAd?.title ?? "");
  const [description, setDescription] = useState(initialAd?.description ?? "");
  const [negotiable, setNegotiable] = useState(initialAd ? initialAd.price === null : false);
  const [priceText, setPriceText] = useState(
    initialAd?.price !== null && initialAd?.price !== undefined ? String(initialAd.price) : "",
  );
  const [sector, setSector] = useState<EconomicSector>(initialAd?.sector ?? "Estación Paipote");
  const [contactPhone, setContactPhone] = useState(initialAd?.contact_phone ?? "+569");
  const [images, setImages] = useState<string[]>(initialAd?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleFileUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      const remaining = Math.max(0, 3 - images.length);
      const batch = Array.from(files).slice(0, remaining);
      const nextUrls: string[] = [];
      for (const file of batch) {
        const res = await uploadEconomicAdImage(file, userId);
        nextUrls.push(res.url);
      }
      if (nextUrls.length > 0) {
        setImages((prev) => [...prev, ...nextUrls].slice(0, 3));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos subir la imagen.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const numericPrice =
      negotiable || !priceText.trim() ? null : Number(priceText.replace(/\D/g, ""));

    const check = economicAdFormSchema.safeParse({
      category_id: categoryId,
      title,
      description,
      price: numericPrice,
      sector,
      contact_phone: contactPhone,
      images,
    });

    if (!check.success) {
      setError(check.error.issues[0]?.message ?? "Revisa los campos del aviso.");
      return;
    }

    setSubmitting(true);
    try {
      await saveUserEconomicAd({
        ...(initialAd?.id ? { id: initialAd.id } : {}),
        userId,
        asAdmin,
        payload: check.data,
      });
      onSaved(
        initialAd
          ? "Aviso actualizado correctamente."
          : asAdmin
            ? "Aviso publicado directamente en Los Económicos."
            : "¡Aviso enviado! Quedó en revisión (Pendiente) y se publicará apenas sea aprobado.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar el aviso.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="eco-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={initialAd ? "Editar aviso económico" : "Publicar aviso gratis"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="eco-modal-card eco-modal-wide">
        <button type="button" className="eco-modal-close" aria-label="Cerrar" onClick={onClose}>
          <X size={20} />
        </button>
        <span className="eco-kicker">LOS ECONÓMICOS DE UNIENDO BARRIOS</span>
        <h2>{initialAd ? "EDITAR AVISO" : "PUBLICAR AVISO GRATIS"}</h2>
        <p>
          Completa los datos de tu aviso. Tendrá vigencia de 30 días y los vecinos podrán escribirte
          directo a tu WhatsApp.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="form-grid">
            <label className="field full">
              Título del aviso * ({title.length}/80)
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value.slice(0, 80))}
                maxLength={80}
                minLength={3}
                required
                placeholder="Ej: Arriendo pieza amoblada en Estación Paipote"
              />
            </label>

            <label className="field">
              Categoría *
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              Sector *
              <select
                value={sector}
                onChange={(e) => setSector(e.target.value as EconomicSector)}
                required
              >
                {ECONOMIC_SECTORS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              Precio en pesos CLP (opcional)
              <input
                type="number"
                min={0}
                step={100}
                disabled={negotiable}
                value={negotiable ? "" : priceText}
                onChange={(e) => setPriceText(e.target.value)}
                placeholder={negotiable ? "A convenir" : "Ej: 25000"}
              />
              <label className="field-checkbox" style={{ fontSize: "13px", fontWeight: 500 }}>
                <input
                  type="checkbox"
                  checked={negotiable}
                  onChange={(e) => setNegotiable(e.target.checked)}
                />
                Mostrar como &ldquo;A convenir&rdquo;
              </label>
            </label>

            <label className="field">
              WhatsApp de contacto * (+569...)
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+56912345678"
                required
              />
            </label>

            <label className="field full">
              Descripción completa *
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                minLength={10}
                maxLength={3000}
                required
                placeholder="Detalla estado, horarios, dirección aproximada o condiciones..."
              />
            </label>

            <div className="field full">
              <span>Fotografías del aviso ({images.length}/3 · JPG, PNG o WebP)</span>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                <label className="button-secondary" style={{ cursor: "pointer" }}>
                  <Upload size={16} />
                  {uploading ? "Optimizando y subiendo…" : "Subir fotos (máx. 3)"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploading || images.length >= 3}
                    style={{ display: "none" }}
                    onChange={(e) => {
                      void handleFileUpload(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              {images.length > 0 && (
                <div className="upload-gallery">
                  {images.map((url, idx) => (
                    <div key={url.slice(0, 48) + idx}>
                      <img src={url} alt={`Foto ${idx + 1}`} loading="lazy" />
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && (
            <p className="form-status form-error" role="alert">
              {error}
            </p>
          )}

          <div className="editor-actions" style={{ marginTop: "20px" }}>
            <button className="button-primary" type="submit" disabled={submitting || uploading}>
              <Check size={18} />
              {submitting ? "Guardando…" : initialAd ? "Guardar cambios" : "Publicar aviso"}
            </button>
            <button type="button" className="button-secondary" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function MyAdsPanel({
  user,
  ads,
  categories,
  onNewAd,
  onEditAd,
  onChanged,
}: {
  user: EconomicUserProfile;
  ads: EconomicAd[];
  categories: EconomicCategory[];
  onNewAd: () => void;
  onEditAd: (ad: EconomicAd) => void;
  onChanged: (msg: string) => void;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const catMap = new Map(categories.map((c) => [c.id, c]));

  async function handleTogglePause(ad: EconomicAd) {
    setBusyId(ad.id);
    try {
      const nextStatus = ad.status === "pausado" ? "aprobado" : "pausado";
      await updateUserAdStatus(ad.id, nextStatus);
      onChanged(nextStatus === "pausado" ? "Aviso pausado." : "Aviso reactivado.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    try {
      await deleteUserEconomicAd(id);
      setConfirmId(null);
      onChanged("Aviso eliminado correctamente.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="eco-my-ads" aria-label="Mis avisos publicados">
      <div className="eco-my-ads-head">
        <div>
          <h2>MIS AVISOS ({ads.length})</h2>
          <p>
            Sesión iniciada como <strong>{user.full_name}</strong> ({user.email}). Solo tú puedes
            editar, pausar o eliminar tus publicaciones.
          </p>
        </div>
        <button type="button" className="button-primary" onClick={onNewAd}>
          <Plus size={18} />
          Publicar nuevo aviso
        </button>
      </div>

      {ads.length === 0 ? (
        <div className="empty-note">
          Todavía no has publicado ningún aviso. Haz clic en{" "}
          <strong>Publicar nuevo aviso</strong> para crear el primero gratis.
        </div>
      ) : (
        <div className="admin-list">
          {ads.map((ad) => {
            const cat = catMap.get(ad.category_id);
            const canTogglePause = ad.status === "aprobado" || ad.status === "pausado";
            return (
              <article key={ad.id} className="admin-row">
                <div className="admin-row-main">
                  {ad.images[0] && (
                    <img src={ad.images[0]} alt="" className="admin-thumb" loading="lazy" />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <h3>{ad.title}</h3>
                    <p>
                      {cat?.name ?? "Otros"} · {formatCLP(ad.price)} · {ad.sector} ·{" "}
                      {dateLabel(ad.created_at)}
                    </p>
                    <div className="admin-badges">
                      <span className={`eco-status-badge status-${ad.status}`}>
                        {statusBadgeLabel(ad.status)}
                      </span>
                      {ad.is_featured && (
                        <span className="eco-status-badge status-featured">★ Destacado</span>
                      )}
                      <span className="admin-status">Vence: {dateLabel(ad.expires_at)}</span>
                    </div>
                  </div>
                </div>
                <div className="admin-row-actions">
                  {canTogglePause && (
                    <button
                      type="button"
                      title={ad.status === "pausado" ? "Reactivar aviso" : "Pausar aviso"}
                      aria-label={ad.status === "pausado" ? "Reactivar aviso" : "Pausar aviso"}
                      disabled={busyId === ad.id}
                      onClick={() => void handleTogglePause(ad)}
                    >
                      {ad.status === "pausado" ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                  )}
                  <button
                    type="button"
                    title="Editar aviso"
                    aria-label={`Editar ${ad.title}`}
                    onClick={() => onEditAd(ad)}
                  >
                    <Pencil size={16} />
                  </button>
                  {confirmId === ad.id ? (
                    <div className="admin-confirm-inline">
                      <button
                        type="button"
                        className="confirm-yes"
                        disabled={busyId === ad.id}
                        onClick={() => void handleDelete(ad.id)}
                      >
                        Confirmar
                      </button>
                      <button type="button" onClick={() => setConfirmId(null)}>
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="danger"
                      title="Eliminar aviso"
                      aria-label={`Eliminar ${ad.title}`}
                      onClick={() => setConfirmId(ad.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function ReportAdModal({
  open,
  adId,
  adTitle,
  onClose,
}: {
  open: boolean;
  adId: string;
  adTitle: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("Información falsa o engañosa");
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await reportEconomicAd({ adId, reason, details });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos enviar el reporte.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      className="eco-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Reportar aviso"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="eco-modal-card">
        <button type="button" className="eco-modal-close" aria-label="Cerrar" onClick={onClose}>
          <X size={20} />
        </button>
        <span className="eco-kicker">MODERACIÓN COMUNITARIA</span>
        <h2>REPORTAR AVISO</h2>
        {sent ? (
          <div style={{ marginTop: "12px" }}>
            <p>
              Gracias por avisarnos. El equipo de Uniendo Barrios revisará el aviso{" "}
              <strong>{adTitle}</strong> a la brevedad.
            </p>
            <button
              type="button"
              className="button-primary"
              style={{ marginTop: "16px" }}
              onClick={onClose}
            >
              Cerrar
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)}>
            <div className="form-grid">
              <label className="field full">
                Motivo del reporte
                <select value={reason} onChange={(e) => setReason(e.target.value)}>
                  <option>Información falsa o engañosa</option>
                  <option>Producto o servicio ya vendido</option>
                  <option>Spam o aviso repetido</option>
                  <option>Contenido inapropiado u ofensivo</option>
                  <option>Número de contacto incorrecto</option>
                </select>
              </label>
              <label className="field full">
                Detalles adicionales (opcional)
                <textarea
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  maxLength={1000}
                  placeholder="Cuéntanos brevemente el motivo…"
                />
              </label>
            </div>
            {error && (
              <p className="form-status form-error" role="alert">
                {error}
              </p>
            )}
            <div className="editor-actions" style={{ marginTop: "18px" }}>
              <button type="submit" className="button-primary" disabled={pending}>
                <Flag size={16} />
                {pending ? "Enviando…" : "Enviar reporte"}
              </button>
              <button type="button" className="button-secondary" onClick={onClose}>
                Cancelar
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ===== ADMIN MODERATION PANEL (FOR /admin) =====

export function AdminEconomicosPanel() {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<"ads" | "categories" | "reports">("ads");
  const [statusFilter, setStatusFilter] = useState<
    "all" | EconomicAdStatus | "featured"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingAd, setEditingAd] = useState<EconomicAd | null>(null);
  const [catName, setCatName] = useState("");
  const [catIcon, setCatIcon] = useState("tag");
  const [editingCat, setEditingCat] = useState<EconomicCategory | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  const query = useQuery({
    queryKey: ["admin-economicos"],
    queryFn: () => fetchAdminEconomicos(),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-economicos"] });
    void queryClient.invalidateQueries({ queryKey: ["public-economicos"] });
  };

  const moderateMutation = useMutation({
    mutationFn: adminModerateEconomicAd,
    onSuccess: () => {
      setFeedback({ type: "success", text: "Aviso actualizado correctamente." });
      invalidateAll();
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "No pudimos actualizar el aviso.",
      });
    },
  });

  const deleteAdMutation = useMutation({
    mutationFn: adminDeleteEconomicAd,
    onSuccess: () => {
      setConfirmDeleteId(null);
      setFeedback({ type: "success", text: "Aviso eliminado." });
      invalidateAll();
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "No pudimos eliminar el aviso.",
      });
    },
  });

  const saveCategoryMutation = useMutation({
    mutationFn: adminSaveEconomicCategory,
    onSuccess: () => {
      setCatName("");
      setCatIcon("tag");
      setEditingCat(null);
      setFeedback({ type: "success", text: "Categoría guardada." });
      invalidateAll();
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "No pudimos guardar la categoría.",
      });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: adminDeleteEconomicCategory,
    onSuccess: () => {
      setFeedback({ type: "success", text: "Categoría eliminada." });
      invalidateAll();
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "No pudimos eliminar la categoría.",
      });
    },
  });

  const dismissReportMutation = useMutation({
    mutationFn: adminDismissEconomicReport,
    onSuccess: () => {
      setFeedback({ type: "success", text: "Reporte marcado como resuelto." });
      invalidateAll();
    },
  });

  if (query.isPending || !query.data) {
    return <p className="empty-note">Cargando moderación de Los Económicos…</p>;
  }

  const { ads, categories, reports } = query.data;
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const adMap = new Map(ads.map((a) => [a.id, a]));
  const pendingCount = ads.filter((a) => a.status === "pendiente").length;

  const q = searchQuery.trim().toLowerCase();
  const filteredAds = ads.filter((ad) => {
    if (statusFilter === "featured" && !ad.is_featured) return false;
    if (statusFilter !== "all" && statusFilter !== "featured" && ad.status !== statusFilter) {
      return false;
    }
    if (!q) return true;
    const catNameStr = catMap.get(ad.category_id)?.name ?? "";
    return `${ad.title} ${ad.description} ${ad.sector} ${ad.author_name ?? ""} ${catNameStr}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="eco-admin-panel">
      {feedback && (
        <div className={`admin-alert ${feedback.type}`} role="status">
          <span>{feedback.text}</span>
          <button
            type="button"
            aria-label="Cerrar aviso"
            style={{ background: "transparent", border: 0 }}
            onClick={() => setFeedback(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="eco-admin-subtabs">
        <button
          type="button"
          className={`filter-button ${subTab === "ads" ? "selected" : ""}`}
          onClick={() => setSubTab("ads")}
        >
          Avisos ({ads.length})
          {pendingCount > 0 && <strong style={{ marginLeft: "6px" }}>· {pendingCount} pend.</strong>}
        </button>
        <button
          type="button"
          className={`filter-button ${subTab === "categories" ? "selected" : ""}`}
          onClick={() => setSubTab("categories")}
        >
          Categorías ({categories.length})
        </button>
        <button
          type="button"
          className={`filter-button ${subTab === "reports" ? "selected" : ""}`}
          onClick={() => setSubTab("reports")}
        >
          Reportes ({reports.length})
        </button>
        <button
          type="button"
          className="button-primary"
          style={{ marginLeft: "auto" }}
          onClick={() => {
            setEditingAd(null);
            setShowCreateModal(true);
          }}
        >
          <Plus size={16} />
          Nuevo aviso oficial
        </button>
      </div>

      {subTab === "ads" && (
        <>
          <div className="admin-toolbar">
            <div className="admin-search-bar">
              <Search size={17} />
              <input
                type="search"
                placeholder="Buscar avisos por título, sector o anunciante…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="admin-status-filters">
              {(
                [
                  ["all", "Todos"],
                  ["pendiente", "Pendientes"],
                  ["aprobado", "Aprobados"],
                  ["featured", "★ Destacados"],
                  ["pausado", "Pausados"],
                  ["rechazado", "Rechazados"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`filter-button ${statusFilter === key ? "selected" : ""}`}
                  onClick={() => setStatusFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="admin-list">
            {filteredAds.length === 0 ? (
              <div className="empty-note">No hay avisos económicos en este filtro.</div>
            ) : (
              filteredAds.map((ad) => {
                const cat = catMap.get(ad.category_id);
                return (
                  <article key={ad.id} className="admin-row">
                    <div className="admin-row-main">
                      {ad.images[0] && (
                        <img src={ad.images[0]} alt="" className="admin-thumb" loading="lazy" />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <h3>{ad.title}</h3>
                        <p>
                          {cat?.name ?? "Otros"} · <strong>{formatCLP(ad.price)}</strong> ·{" "}
                          {ad.sector} · {ad.contact_phone} · {ad.author_name ?? "Vecino"}
                        </p>
                        <div className="admin-badges">
                          <span className={`eco-status-badge status-${ad.status}`}>
                            {statusBadgeLabel(ad.status)}
                          </span>
                          {ad.is_featured && (
                            <span className="eco-status-badge status-featured">★ Destacado</span>
                          )}
                          <span className="admin-status">{dateTimeLabel(ad.created_at)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="admin-row-actions">
                      {ad.status !== "aprobado" && (
                        <button
                          type="button"
                          title="Aprobar aviso"
                          aria-label={`Aprobar ${ad.title}`}
                          disabled={moderateMutation.isPending}
                          onClick={() =>
                            moderateMutation.mutate({ id: ad.id, status: "aprobado" })
                          }
                        >
                          <CheckCircle2 size={16} />
                        </button>
                      )}
                      {ad.status !== "rechazado" && (
                        <button
                          type="button"
                          title="Rechazar aviso"
                          aria-label={`Rechazar ${ad.title}`}
                          disabled={moderateMutation.isPending}
                          onClick={() =>
                            moderateMutation.mutate({ id: ad.id, status: "rechazado" })
                          }
                        >
                          <XCircle size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        title={ad.is_featured ? "Quitar de destacados" : "Marcar como Destacado"}
                        aria-label={ad.is_featured ? "Quitar de destacados" : "Destacar aviso"}
                        disabled={moderateMutation.isPending}
                        onClick={() =>
                          moderateMutation.mutate({ id: ad.id, is_featured: !ad.is_featured })
                        }
                        style={
                          ad.is_featured
                            ? { background: "var(--primary)", borderColor: "var(--ink)" }
                            : undefined
                        }
                      >
                        <Star size={16} fill={ad.is_featured ? "currentColor" : "none"} />
                      </button>
                      <button
                        type="button"
                        title="Editar aviso"
                        aria-label={`Editar ${ad.title}`}
                        onClick={() => {
                          setEditingAd(ad);
                          setShowCreateModal(true);
                        }}
                      >
                        <Pencil size={16} />
                      </button>
                      {confirmDeleteId === ad.id ? (
                        <div className="admin-confirm-inline">
                          <button
                            type="button"
                            className="confirm-yes"
                            disabled={deleteAdMutation.isPending}
                            onClick={() => deleteAdMutation.mutate(ad.id)}
                          >
                            Confirmar
                          </button>
                          <button type="button" onClick={() => setConfirmDeleteId(null)}>
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="danger"
                          title="Eliminar aviso"
                          aria-label={`Eliminar ${ad.title}`}
                          onClick={() => setConfirmDeleteId(ad.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </>
      )}

      {subTab === "categories" && (
        <div className="eco-admin-categories">
          <form
            className="admin-editor"
            style={{ marginBottom: "20px" }}
            onSubmit={(e) => {
              e.preventDefault();
              saveCategoryMutation.mutate({
                ...(editingCat?.id ? { id: editingCat.id } : {}),
                name: catName,
                icon: catIcon,
              });
            }}
          >
            <h3 style={{ marginBottom: "14px" }}>
              {editingCat ? `Editar categoría: ${editingCat.name}` : "Agregar nueva categoría"}
            </h3>
            <div className="form-grid">
              <label className="field">
                Nombre de la categoría *
                <input
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Ej: Gastronomía"
                  required
                  minLength={2}
                  maxLength={60}
                />
              </label>
              <label className="field">
                Ícono
                <select value={catIcon} onChange={(e) => setCatIcon(e.target.value)}>
                  {AVAILABLE_CATEGORY_ICONS.map((ic) => (
                    <option key={ic.id} value={ic.id}>
                      {ic.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="editor-actions" style={{ marginTop: "14px" }}>
              <button
                type="submit"
                className="button-primary"
                disabled={saveCategoryMutation.isPending}
              >
                <Check size={16} />
                {editingCat ? "Guardar categoría" : "Crear categoría"}
              </button>
              {editingCat && (
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => {
                    setEditingCat(null);
                    setCatName("");
                    setCatIcon("tag");
                  }}
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="admin-list">
            {categories.map((cat) => (
              <article key={cat.id} className="admin-row">
                <div className="admin-row-main">
                  <div className="eco-cat-icon-box">
                    <CategoryIcon name={cat.icon} size={20} />
                  </div>
                  <div>
                    <h3>{cat.name}</h3>
                    <p>Slug: /{cat.slug}</p>
                  </div>
                </div>
                <div className="admin-row-actions">
                  <button
                    type="button"
                    title="Editar categoría"
                    onClick={() => {
                      setEditingCat(cat);
                      setCatName(cat.name);
                      setCatIcon(cat.icon);
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    className="danger"
                    title="Eliminar categoría"
                    disabled={deleteCategoryMutation.isPending}
                    onClick={() => deleteCategoryMutation.mutate(cat.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {subTab === "reports" && (
        <div className="admin-list">
          {reports.length === 0 ? (
            <div className="empty-note">No hay reportes pendientes de revisión.</div>
          ) : (
            reports.map((rep) => {
              const targetAd = adMap.get(rep.ad_id);
              return (
                <article key={rep.id} className="admin-row admin-message">
                  <div>
                    <div className="admin-badges" style={{ marginBottom: "6px" }}>
                      <span className="eco-status-badge status-rechazado">{rep.reason}</span>
                      <span className="admin-status">{dateTimeLabel(rep.created_at)}</span>
                    </div>
                    <h3>{targetAd?.title ?? `Aviso ${rep.ad_id}`}</h3>
                    {rep.details && <p className="message-body">{rep.details}</p>}
                  </div>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      title="Marcar reporte como revisado"
                      onClick={() => dismissReportMutation.mutate(rep.id)}
                    >
                      <Check size={16} />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {showCreateModal && (
        <EconomicAdFormModal
          open={showCreateModal}
          categories={categories}
          userId="admin"
          {...(editingAd ? { initialAd: editingAd } : {})}
          asAdmin
          onClose={() => {
            setShowCreateModal(false);
            setEditingAd(null);
          }}
          onSaved={(msg) => {
            setShowCreateModal(false);
            setEditingAd(null);
            setFeedback({ type: "success", text: msg });
            invalidateAll();
          }}
        />
      )}
    </div>
  );
}

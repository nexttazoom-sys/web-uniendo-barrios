import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bold,
  CalendarDays,
  Check,
  Clock3,
  Database,
  Download,
  Eye,
  EyeOff,
  ExternalLink,
  Handshake,
  HardDrive,
  Heading2,
  Image as ImageIcon,
  Inbox,
  Italic,
  List,
  LogOut,
  Menu,
  Newspaper,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import {
  deleteAdminRecord,
  exportLocalStoreJson,
  importLocalStoreJson,
  loginAdmin,
  reorderAdminRecords,
  saveAdminRecord,
  uploadAdminMedia,
  type AdminData,
  type RecordPayload,
} from "@/lib/cms";
import {
  dateLabel,
  dateTimeLabel,
  site,
  slugify,
  youtubeId,
  type ContentRecord,
  type ContentTable,
} from "@/lib/community";
import { RichBody, VideoPlayer } from "./content";

export type AdminTab = ContentTable | "messages";

const TAB_META: Record<AdminTab, { label: string; singular: string; description: string }> = {
  banners: {
    label: "Portada",
    singular: "destacado",
    description: "Carrusel principal que se muestra en la portada del sitio.",
  },
  events: {
    label: "Eventos",
    singular: "evento o taller",
    description: "Encuentros comunitarios, cursos y talleres publicados en /eventos.",
  },
  news: {
    label: "Noticias",
    singular: "noticia",
    description: "Historias, novedades y comunicados de la agrupación en /noticias.",
  },
  videos: {
    label: "Videos",
    singular: "video",
    description: "Videos de YouTube destacados en la sección /videos.",
  },
  collaborators: {
    label: "Colaboradores",
    singular: "colaborador",
    description: "Agrupaciones, auspiciadores y aliados comunitarios.",
  },
  messages: {
    label: "Mensajes",
    singular: "mensaje",
    description: "Mensajes privados recibidos desde el formulario de /contacto.",
  },
};

function toLocalDateTimeInput(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDateTimeInput(value: string) {
  if (!value.trim()) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function sanitizeFileName(name: string, overrideExt?: string) {
  const parts = name.split(".");
  const rawExt = parts.length > 1 ? (parts.pop() ?? "jpg") : "jpg";
  const ext = (overrideExt ?? rawExt).toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const base = parts
    .join(".")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return `${base || "imagen"}.${ext}`;
}

async function optimizeImageFile(
  file: File,
  maxWidth = 1600,
): Promise<{ blob: Blob; ext: string; contentType: string }> {
  if (file.type === "image/svg+xml" || file.type === "image/gif") {
    return {
      blob: file,
      ext: file.type === "image/svg+xml" ? "svg" : "gif",
      contentType: file.type,
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({
          blob: file,
          ext: file.type === "image/png" ? "png" : "jpg",
          contentType: file.type,
        });
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outType = file.type === "image/png" ? "image/webp" : "image/jpeg";
      const outExt = file.type === "image/png" ? "webp" : "jpg";
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size < file.size) {
            resolve({ blob, ext: outExt, contentType: outType });
          } else {
            resolve({
              blob: file,
              ext: file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg",
              contentType: file.type,
            });
          }
        },
        outType,
        0.82,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ blob: file, ext: "jpg", contentType: file.type || "image/jpeg" });
    };

    img.src = objectUrl;
  });
}

function resolvePreviewUrl(path: string, signedUrls: Record<string, string>) {
  if (!path) return "";
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("/") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  return signedUrls[path] ?? "";
}

export function AdminLogin({ onSuccess }: { onSuccess: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError("Ingresa tu usuario y contraseña.");
      return;
    }
    setPending(true);
    try {
      const res = await loginAdmin(username.trim(), password);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      onSuccess();
    } catch {
      setError("No pudimos iniciar sesión. Inténtalo nuevamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="admin-login">
      <div className="login-card">
        <img src={site.logo} width="82" height="82" alt="Uniendo Barrios" />
        <h1>ADMINISTRACIÓN</h1>
        <p>
          Ingresa con tu cuenta de administrador para gestionar portada, eventos, noticias, videos,
          colaboradores y mensajes.
        </p>
        <form onSubmit={handleSubmit}>
          <label className="field">
            Usuario
            <input
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="Usuario administrador"
              required
            />
          </label>
          <label className="field">
            Contraseña
            <div className="password-input">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          <button className="button-primary" type="submit" disabled={pending}>
            {pending ? "Ingresando…" : "Iniciar sesión"}
          </button>
          {error && (
            <p className="form-status form-error" role="alert">
              {error}
            </p>
          )}
        </form>
        <Link to="/" className="text-link">
          <ArrowLeft size={16} />
          Volver al sitio público
        </Link>
      </div>
    </div>
  );
}

type EditorFormState = {
  title: string;
  body: string;
  label: string;
  link: string;
  emoji: string;
  image: string;
  gallery: string[];
  slug: string;
  category: string;
  event_date: string;
  event_time: string;
  location: string;
  sponsors: string;
  youtube_url: string;
  active: boolean;
  starts_at: string;
  ends_at: string;
  sort_order: number;
  status: "draft" | "published";
  publish_at: string;
};

function createInitialState(table: ContentTable, record?: ContentRecord): EditorFormState {
  const today = new Date().toISOString().slice(0, 10);
  const nowLocal = toLocalDateTimeInput(new Date().toISOString());

  const defaultCategory =
    table === "events"
      ? "Encuentro comunitario"
      : table === "news"
        ? "Comunidad"
        : table === "collaborators"
          ? "Aliado comunitario"
          : "";

  return {
    title: record?.title ?? "",
    body: record?.body ?? "",
    label: record?.label ?? "",
    link: record?.link ?? "/eventos",
    emoji: record?.emoji ?? "",
    image: record?.image ?? "",
    gallery: record?.gallery ?? [],
    slug: record?.slug ?? "",
    category: record?.category ?? defaultCategory,
    event_date: record?.event_date ?? today,
    event_time: record?.event_time ?? "19:00",
    location: record?.location ?? "Centro Comunitario, Paipote",
    sponsors: record?.sponsors ?? "",
    youtube_url: record?.youtube_url ?? "",
    active: record?.active ?? true,
    starts_at: toLocalDateTimeInput(record?.starts_at),
    ends_at: toLocalDateTimeInput(record?.ends_at),
    sort_order: record?.sort_order ?? 0,
    status: record?.status === "published" ? "published" : "draft",
    publish_at: record?.publish_at ? toLocalDateTimeInput(record.publish_at) : nowLocal,
  };
}

function AdminEditor({
  table,
  record,
  signedUrls,
  onSignedUrl,
  onSaved,
  onCancel,
}: {
  table: ContentTable;
  record?: ContentRecord;
  signedUrls: Record<string, string>;
  onSignedUrl: (path: string, url: string) => void;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [form, setForm] = useState<EditorFormState>(() => createInitialState(table, record));
  const [slugTouched, setSlugTouched] = useState(Boolean(record?.slug));
  const [showPreview, setShowPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function applyRichFormat(kind: "bold" | "italic" | "heading" | "list") {
    const el = bodyRef.current;
    const value = form.body;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const selected = value.slice(start, end);

    let replacement = "";
    if (kind === "bold") replacement = `**${selected || "texto destacado"}**`;
    else if (kind === "italic") replacement = `*${selected || "texto en cursiva"}*`;
    else if (kind === "heading") replacement = `\n## ${selected || "Subtítulo"}\n`;
    else replacement = `\n- ${selected || "Elemento de la lista"}`;

    const next = value.slice(0, start) + replacement + value.slice(end);
    setForm((p) => ({ ...p, body: next }));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const cursor = start + replacement.length;
      el.setSelectionRange(cursor, cursor);
    });
  }

  const mutation = useMutation({
    mutationFn: saveAdminRecord,
    onSuccess: () => {
      onSaved(record ? "Cambios guardados correctamente." : "Contenido creado correctamente.");
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "No pudimos guardar el contenido.");
    },
  });

  async function uploadFiles(files: FileList | null, target: "cover" | "gallery") {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      const allowedTypes =
        table === "collaborators"
          ? ["image/jpeg", "image/png", "image/webp", "image/svg+xml"]
          : ["image/jpeg", "image/png", "image/webp", "image/gif"];
      const uploadedPaths: string[] = [];

      for (const file of Array.from(files)) {
        if (!allowedTypes.includes(file.type)) {
          setError(
            table === "collaborators"
              ? "Para logos se permiten archivos PNG, SVG, JPG o WebP."
              : "Solo se permiten imágenes JPG, PNG, WebP o GIF.",
          );
          continue;
        }
        if (file.size > 10 * 1024 * 1024) {
          setError("Cada imagen debe pesar máximo 10 MB antes de optimizar.");
          continue;
        }

        const optimized = await optimizeImageFile(file, table === "collaborators" ? 800 : 1200);
        try {
          const uploaded = await uploadAdminMedia({
            table,
            fileName: sanitizeFileName(file.name, optimized.ext),
            blob: optimized.blob,
            contentType: optimized.contentType,
          });
          if (uploaded.previewUrl) {
            onSignedUrl(uploaded.path, uploaded.previewUrl);
          }
          uploadedPaths.push(uploaded.path);
        } catch (err) {
          setError(
            `No pudimos subir ${file.name}: ${err instanceof Error ? err.message : "error"}`,
          );
        }
      }

      if (uploadedPaths.length > 0) {
        if (target === "cover") {
          setForm((prev) => ({ ...prev, image: uploadedPaths[0] ?? prev.image }));
        } else {
          setForm((prev) => ({
            ...prev,
            gallery: [...prev.gallery, ...uploadedPaths].slice(0, 10),
          }));
        }
      }
    } finally {
      setUploading(false);
    }
  }

  function moveGalleryPhoto(index: number, delta: -1 | 1) {
    setForm((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.gallery.length) return prev;
      const next = [...prev.gallery];
      const currentItem = next[index];
      const swapItem = next[target];
      if (currentItem === undefined || swapItem === undefined) return prev;
      next[index] = swapItem;
      next[target] = currentItem;
      return { ...prev, gallery: next };
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const title = form.title.trim();
    if (title.length < 2) {
      setError("El título debe tener al menos 2 caracteres.");
      return;
    }

    const publishIso = fromLocalDateTimeInput(form.publish_at) ?? new Date().toISOString();

    if (table === "events" || table === "news") {
      const cleanSlug = (form.slug.trim() || slugify(title)).toLowerCase();
      if (!/^[a-z0-9-]+$/.test(cleanSlug)) {
        setError("El enlace (slug) solo puede contener minúsculas, números y guiones.");
        return;
      }
      if (table === "events" && !/^\d{4}-\d{2}-\d{2}$/.test(form.event_date)) {
        setError("Selecciona una fecha válida para el evento.");
        return;
      }
    }

    if (table === "banners") {
      const linkVal = form.link.trim() || "/contacto";
      if (!linkVal.startsWith("/") || linkVal.startsWith("//")) {
        setError(
          "El enlace del banner debe ser una ruta interna que comience con / (ej. /eventos).",
        );
        return;
      }
    }

    if ((table === "videos" || table === "news") && form.youtube_url.trim()) {
      if (!youtubeId(form.youtube_url)) {
        setError("El enlace de YouTube no es válido. Usa una URL de youtube.com o youtu.be.");
        return;
      }
    }

    if (table === "videos" && !form.youtube_url.trim()) {
      setError("Ingresa el enlace de YouTube del video.");
      return;
    }

    const payload: RecordPayload = {
      title,
      image: form.image.trim(),
      sort_order: Number.isFinite(form.sort_order) ? Math.max(0, Math.floor(form.sort_order)) : 0,
      status: form.status,
      publish_at: publishIso,
    };

    if (table === "banners") {
      payload.label = form.label.trim();
      payload.body = form.body;
      payload.link = form.link.trim() || "/contacto";
      payload.emoji = form.emoji.trim();
      payload.active = form.active;
      payload.starts_at = fromLocalDateTimeInput(form.starts_at);
      payload.ends_at = fromLocalDateTimeInput(form.ends_at);
    } else if (table === "events") {
      payload.slug = (form.slug.trim() || slugify(title)).toLowerCase();
      payload.category = form.category.trim() || "Encuentro comunitario";
      payload.event_date = form.event_date;
      payload.event_time = form.event_time.trim();
      payload.location = form.location.trim() || "Paipote";
      payload.sponsors = form.sponsors.trim();
      payload.body = form.body;
      payload.gallery = form.gallery;
    } else if (table === "news") {
      payload.slug = (form.slug.trim() || slugify(title)).toLowerCase();
      payload.category = form.category.trim() || "Comunidad";
      payload.body = form.body;
      payload.gallery = form.gallery;
      payload.youtube_url = form.youtube_url.trim();
    } else if (table === "videos") {
      payload.youtube_url = form.youtube_url.trim();
      payload.body = form.body;
    } else if (table === "collaborators") {
      payload.category = form.category.trim() || "Aliado comunitario";
    }

    mutation.mutate({
      table,
      ...(record?.id ? { id: record.id } : {}),
      record: payload,
    });
  }

  const coverPreview = resolvePreviewUrl(form.image, signedUrls);
  const ytPreviewId = youtubeId(form.youtube_url);
  const acceptTypes =
    table === "collaborators"
      ? "image/png,image/svg+xml,image/jpeg,image/webp"
      : "image/jpeg,image/png,image/webp,image/gif";

  return (
    <section className="admin-editor">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "18px",
        }}
      >
        <h2>
          {record ? `Editar ${TAB_META[table].singular}` : `Nuevo ${TAB_META[table].singular}`}
        </h2>
        <button
          type="button"
          className="button-secondary"
          onClick={() => setShowPreview((v) => !v)}
        >
          <Eye size={16} />
          {showPreview ? "Ocultar vista previa" : "Vista previa"}
        </button>
      </div>

      {showPreview && (
        <div className="admin-preview">
          <span className="detail-category">
            {form.emoji ? `${form.emoji} ` : ""}
            {form.category || form.label || TAB_META[table].label} ·{" "}
            {form.status === "published" ? "Publicado" : "Borrador"}
          </span>
          <h3>{form.title || "Título de ejemplo"}</h3>
          {table === "events" && (
            <p style={{ margin: "6px 0", fontWeight: 600 }}>
              {form.event_date ? dateLabel(form.event_date) : ""} · {form.event_time} horas ·{" "}
              {form.location}
            </p>
          )}
          {coverPreview && <img src={coverPreview} alt={form.title || "Vista previa"} />}
          {form.body && <RichBody text={form.body} />}
          {ytPreviewId && (
            <VideoPlayer url={form.youtube_url} title={form.title || "Vista previa de video"} />
          )}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          <label className="field full">
            Título *
            <input
              value={form.title}
              onChange={(e) => {
                const nextTitle = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  title: nextTitle,
                  ...((table === "events" || table === "news") && !slugTouched
                    ? { slug: slugify(nextTitle) }
                    : {}),
                }));
              }}
              required
              minLength={2}
              maxLength={200}
              placeholder="Ej: Rescatando la memoria de Paipote"
            />
          </label>

          {table === "banners" && (
            <>
              <label className="field">
                Etiqueta superior
                <input
                  value={form.label}
                  onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                  maxLength={100}
                  placeholder="Ej: ENCUENTRO COMUNITARIO"
                />
              </label>
              <label className="field">
                Enlace del botón secundario
                <input
                  value={form.link}
                  onChange={(e) => setForm((p) => ({ ...p, link: e.target.value }))}
                  placeholder="/eventos"
                />
              </label>
              <label className="field">
                Emoji (opcional)
                <input
                  value={form.emoji}
                  onChange={(e) => setForm((p) => ({ ...p, emoji: e.target.value }))}
                  maxLength={20}
                  placeholder="Ej: 🎭"
                />
              </label>
            </>
          )}

          {(table === "events" || table === "news") && (
            <label className="field">
              Enlace único (slug) *
              <input
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm((p) => ({ ...p, slug: e.target.value.toLowerCase().replace(/\s+/g, "-") }));
                }}
                required
                placeholder="rescatando-la-memoria-de-paipote"
              />
            </label>
          )}

          {(table === "events" || table === "news" || table === "collaborators") && (
            <label className="field">
              Categoría
              <input
                list={`categories-${table}`}
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                maxLength={100}
              />
              <datalist id={`categories-${table}`}>
                {table === "events" && (
                  <>
                    <option value="Encuentro comunitario" />
                    <option value="Cursos y Talleres" />
                    <option value="Festival" />
                    <option value="Comunidad" />
                  </>
                )}
                {table === "news" && (
                  <>
                    <option value="Comunidad" />
                    <option value="Cultura" />
                    <option value="Eventos" />
                    <option value="Talleres" />
                  </>
                )}
                {table === "collaborators" && (
                  <>
                    <option value="Agrupación fundadora" />
                    <option value="Auspiciador" />
                    <option value="Aliado comunitario" />
                  </>
                )}
              </datalist>
            </label>
          )}

          {table === "events" && (
            <>
              <label className="field">
                Fecha del encuentro *
                <input
                  type="date"
                  value={form.event_date}
                  onChange={(e) => setForm((p) => ({ ...p, event_date: e.target.value }))}
                  required
                />
              </label>
              <label className="field">
                Horario
                <input
                  value={form.event_time}
                  onChange={(e) => setForm((p) => ({ ...p, event_time: e.target.value }))}
                  placeholder="19:00"
                  maxLength={20}
                />
              </label>
              <label className="field">
                Lugar
                <input
                  value={form.location}
                  onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                  placeholder="Centro Comunitario, Paipote"
                  maxLength={300}
                />
              </label>
              <label className="field">
                Auspician / Acompañan
                <input
                  value={form.sponsors}
                  onChange={(e) => setForm((p) => ({ ...p, sponsors: e.target.value }))}
                  placeholder="Ej: Kinross"
                  maxLength={1000}
                />
              </label>
            </>
          )}

          {(table === "videos" || table === "news") && (
            <label className="field full">
              Enlace de YouTube {table === "videos" ? "*" : "(opcional)"}
              <input
                value={form.youtube_url}
                onChange={(e) => setForm((p) => ({ ...p, youtube_url: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=..."
                required={table === "videos"}
              />
              {form.youtube_url.trim() && (
                <small style={{ color: ytPreviewId ? "oklch(0.45 0.14 148)" : "var(--destructive)" }}>
                  {ytPreviewId
                    ? `Video detectado correctamente (ID: ${ytPreviewId})`
                    : "Ingresa una URL válida de YouTube (youtube.com o youtu.be)."}
                </small>
              )}
            </label>
          )}

          {table !== "collaborators" && (
            <div className="field full">
              <div className="rich-toolbar-header">
                <label htmlFor={`editor-body-${table}`}>Contenido / Descripción</label>
                <div className="rich-toolbar" role="toolbar" aria-label="Formato de texto">
                  <button
                    type="button"
                    title="Negrita"
                    aria-label="Insertar negrita"
                    onClick={() => applyRichFormat("bold")}
                  >
                    <Bold size={15} />
                  </button>
                  <button
                    type="button"
                    title="Cursiva"
                    aria-label="Insertar cursiva"
                    onClick={() => applyRichFormat("italic")}
                  >
                    <Italic size={15} />
                  </button>
                  <button
                    type="button"
                    title="Subtítulo"
                    aria-label="Insertar subtítulo"
                    onClick={() => applyRichFormat("heading")}
                  >
                    <Heading2 size={15} />
                  </button>
                  <button
                    type="button"
                    title="Lista con viñetas"
                    aria-label="Insertar lista"
                    onClick={() => applyRichFormat("list")}
                  >
                    <List size={15} />
                  </button>
                </div>
              </div>
              <textarea
                id={`editor-body-${table}`}
                ref={bodyRef}
                value={form.body}
                onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))}
                placeholder="Escribe los detalles. Usa los botones superiores para negrita, cursiva, subtítulos o listas."
              />
            </div>
          )}

          <div className="field full">
            <span>
              {table === "collaborators"
                ? "Logo (PNG, SVG o JPG)"
                : table === "events"
                  ? "Afiche o imagen principal (se optimiza al subir)"
                  : "Imagen principal (se optimiza al subir)"}
            </span>
            <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
              <label className="button-secondary" style={{ cursor: "pointer" }}>
                <Upload size={16} />
                {uploading ? "Optimizando y subiendo…" : "Subir imagen"}
                <input
                  type="file"
                  accept={acceptTypes}
                  style={{ display: "none" }}
                  disabled={uploading}
                  onChange={(e) => {
                    void uploadFiles(e.target.files, "cover");
                    e.target.value = "";
                  }}
                />
              </label>
              {form.image && (
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => setForm((p) => ({ ...p, image: "" }))}
                >
                  <X size={16} />
                  Quitar imagen
                </button>
              )}
            </div>
            {coverPreview && (
              <div className="upload-gallery">
                <div>
                  <img src={coverPreview} alt="Imagen principal" loading="lazy" />
                </div>
              </div>
            )}
          </div>

          {(table === "events" || table === "news") && (
            <div className="field full">
              <span>Galería de fotografías ({form.gallery.length}/10 · reordenable)</span>
              <label className="button-secondary" style={{ width: "fit-content", cursor: "pointer" }}>
                <Upload size={16} />
                {uploading ? "Optimizando y subiendo…" : "Agregar fotos a la galería"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  style={{ display: "none" }}
                  disabled={uploading || form.gallery.length >= 10}
                  onChange={(e) => {
                    void uploadFiles(e.target.files, "gallery");
                    e.target.value = "";
                  }}
                />
              </label>
              {form.gallery.length > 0 && (
                <div className="upload-gallery">
                  {form.gallery.map((path, idx) => {
                    const url = resolvePreviewUrl(path, signedUrls);
                    return (
                      <div key={path.slice(0, 48) + idx}>
                        {url ? (
                          <img src={url} alt={`Foto ${idx + 1}`} loading="lazy" />
                        ) : (
                          <div className="admin-thumb" />
                        )}
                        <div className="upload-gallery-controls">
                          <button
                            type="button"
                            aria-label="Mover a la izquierda"
                            disabled={idx === 0}
                            onClick={() => moveGalleryPhoto(idx, -1)}
                          >
                            <ArrowLeft size={12} />
                          </button>
                          <button
                            type="button"
                            aria-label="Mover a la derecha"
                            disabled={idx === form.gallery.length - 1}
                            onClick={() => moveGalleryPhoto(idx, 1)}
                          >
                            <ArrowRight size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                gallery: p.gallery.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            Quitar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <label className="field">
            Estado de publicación
            <select
              value={form.status}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  status: e.target.value === "published" ? "published" : "draft",
                }))
              }
            >
              <option value="published">Publicado (visible en el sitio)</option>
              <option value="draft">Borrador (solo visible aquí)</option>
            </select>
          </label>

          <label className="field">
            Fecha y hora de publicación
            <input
              type="datetime-local"
              value={form.publish_at}
              onChange={(e) => setForm((p) => ({ ...p, publish_at: e.target.value }))}
            />
          </label>

          <label className="field">
            Orden (menor aparece primero)
            <input
              type="number"
              min={0}
              max={9999}
              value={form.sort_order}
              onChange={(e) => setForm((p) => ({ ...p, sort_order: Number(e.target.value) || 0 }))}
            />
          </label>

          {table === "banners" && (
            <>
              <label
                className="field field-checkbox"
                style={{ alignSelf: "end", paddingBottom: "12px" }}
              >
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                />
                Banner activo en el carrusel
              </label>
              <label className="field">
                Mostrar desde (opcional)
                <input
                  type="datetime-local"
                  value={form.starts_at}
                  onChange={(e) => setForm((p) => ({ ...p, starts_at: e.target.value }))}
                />
              </label>
              <label className="field">
                Mostrar hasta (opcional)
                <input
                  type="datetime-local"
                  value={form.ends_at}
                  onChange={(e) => setForm((p) => ({ ...p, ends_at: e.target.value }))}
                />
              </label>
            </>
          )}
        </div>

        {error && (
          <p className="form-status form-error" role="alert">
            {error}
          </p>
        )}

        <div className="editor-actions">
          <button
            className="button-primary"
            type="submit"
            disabled={mutation.isPending || uploading}
          >
            <Check size={18} />
            {mutation.isPending ? "Guardando…" : "Guardar cambios"}
          </button>
          <button type="button" className="button-secondary" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </form>
    </section>
  );
}

export function AdminDashboard({
  data,
  onRefresh,
  onLogout,
  isFetching,
}: {
  data: AdminData;
  onRefresh: () => void;
  onLogout: () => void;
  isFetching: boolean;
}) {
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<AdminTab>("banners");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "scheduled" | "draft">(
    "all",
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<
    { mode: "create" } | { mode: "edit"; record: ContentRecord } | null
  >(null);
  const [localSignedUrls, setLocalSignedUrls] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  const mergedSignedUrls = { ...data.signedUrls, ...localSignedUrls };

  const deleteMutation = useMutation({
    mutationFn: deleteAdminRecord,
    onSuccess: () => {
      setConfirmDeleteId(null);
      setFeedback({ type: "success", text: "Elemento eliminado correctamente." });
      void queryClient.invalidateQueries({ queryKey: ["public-content"] });
      onRefresh();
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "No pudimos eliminar el registro.",
      });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: reorderAdminRecords,
    onSuccess: () => {
      setFeedback({ type: "success", text: "Orden actualizado." });
      void queryClient.invalidateQueries({ queryKey: ["public-content"] });
      onRefresh();
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "No pudimos actualizar el orden.",
      });
    },
  });

  const quickToggleMutation = useMutation({
    mutationFn: saveAdminRecord,
    onSuccess: () => {
      setFeedback({ type: "success", text: "Estado de publicación actualizado." });
      void queryClient.invalidateQueries({ queryKey: ["public-content"] });
      onRefresh();
    },
    onError: (err) => {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "No pudimos actualizar el estado.",
      });
    },
  });

  function handleQuickToggle(table: ContentTable, record: ContentRecord) {
    const nextStatus = record.status === "published" ? "draft" : "published";
    const payload: RecordPayload = {
      title: record.title,
      image: record.image ?? "",
      sort_order: record.sort_order ?? 0,
      status: nextStatus,
      publish_at: record.publish_at || new Date().toISOString(),
    };
    if (table === "banners") {
      payload.label = record.label ?? "";
      payload.body = record.body ?? "";
      payload.link = record.link || "/contacto";
      payload.emoji = record.emoji ?? "";
      payload.active = record.active ?? true;
      payload.starts_at = record.starts_at ?? null;
      payload.ends_at = record.ends_at ?? null;
    } else if (table === "events") {
      payload.slug = record.slug ?? slugify(record.title);
      payload.category = record.category ?? "Encuentro comunitario";
      payload.event_date = record.event_date ?? new Date().toISOString().slice(0, 10);
      payload.event_time = record.event_time ?? "";
      payload.location = record.location ?? "Paipote";
      payload.sponsors = record.sponsors ?? "";
      payload.body = record.body ?? "";
      payload.gallery = record.gallery ?? [];
    } else if (table === "news") {
      payload.slug = record.slug ?? slugify(record.title);
      payload.category = record.category ?? "Comunidad";
      payload.body = record.body ?? "";
      payload.gallery = record.gallery ?? [];
      payload.youtube_url = record.youtube_url ?? "";
    } else if (table === "videos") {
      payload.youtube_url = record.youtube_url ?? "";
      payload.body = record.body ?? "";
    } else if (table === "collaborators") {
      payload.category = record.category ?? "Aliado comunitario";
    }

    quickToggleMutation.mutate({ table, id: record.id, record: payload });
  }

  function handleMove(table: ContentTable, records: ContentRecord[], idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= records.length) return;
    const reordered = [...records];
    const current = reordered[idx];
    const swap = reordered[target];
    if (!current || !swap) return;
    reordered[idx] = swap;
    reordered[target] = current;
    reorderMutation.mutate({
      table,
      items: reordered.map((item, i) => ({ id: item.id, sort_order: i })),
    });
  }

  function handleExportBackup() {
    const json = exportLocalStoreJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `uniendo-barrios-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportBackup(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importLocalStoreJson(text);
      void queryClient.invalidateQueries({ queryKey: ["public-content"] });
      onRefresh();
      setFeedback({ type: "success", text: "Respaldo JSON importado correctamente." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "No pudimos leer el archivo JSON.",
      });
    }
  }

  const sidebarItems: { id: AdminTab; icon: typeof ImageIcon; count: number }[] = [
    { id: "banners", icon: ImageIcon, count: data.content.banners.length },
    { id: "events", icon: CalendarDays, count: data.content.events.length },
    { id: "news", icon: Newspaper, count: data.content.news.length },
    { id: "videos", icon: Video, count: data.content.videos.length },
    { id: "collaborators", icon: Handshake, count: data.content.collaborators.length },
    { id: "messages", icon: Inbox, count: data.messages.length },
  ];

  const q = searchQuery.trim().toLowerCase();
  const nowMs = Date.now();
  const allRecords = tab === "messages" ? [] : data.content[tab];
  const filteredRecords = allRecords.filter((rec) => {
    const isScheduled = rec.status === "published" && Date.parse(rec.publish_at) > nowMs;
    const isLivePublished = rec.status === "published" && !isScheduled;
    if (statusFilter === "published" && !isLivePublished) return false;
    if (statusFilter === "scheduled" && !isScheduled) return false;
    if (statusFilter === "draft" && rec.status !== "draft") return false;
    if (!q) return true;
    return `${rec.title} ${rec.category ?? ""} ${rec.label ?? ""} ${rec.body ?? ""} ${rec.location ?? ""}`
      .toLowerCase()
      .includes(q);
  });

  const filteredMessages = q
    ? data.messages.filter((m) =>
        `${m.name} ${m.email} ${m.reason} ${m.message}`.toLowerCase().includes(q),
      )
    : data.messages;

  return (
    <div className={`admin-layout ${sidebarOpen ? "expanded" : ""}`}>
      <aside className="admin-sidebar" aria-label="Menú de administración">
        <img src={site.logo} width="78" height="78" alt="Uniendo Barrios" />
        <div className="admin-mode-pill" title="Origen de datos activo">
          {data.mode === "supabase" ? <Database size={14} /> : <HardDrive size={14} />}
          <span>{data.mode === "supabase" ? "Supabase conectado" : "Modo Local (sin BD)"}</span>
        </div>
        {sidebarItems.map(({ id, icon: Icon, count }) => (
          <button
            key={id}
            className={tab === id ? "selected" : ""}
            onClick={() => {
              setTab(id);
              setSearchQuery("");
              setStatusFilter("all");
              setConfirmDeleteId(null);
              setEditing(null);
              setFeedback(null);
              setSidebarOpen(false);
            }}
          >
            <Icon size={18} />
            <span>{TAB_META[id].label}</span>
            <span className="admin-count">{count}</span>
          </button>
        ))}

        <div className="admin-bottom">
          {data.mode === "local" && (
            <>
              <button type="button" onClick={handleExportBackup}>
                <Download size={16} />
                <span>Exportar JSON</span>
              </button>
              <label className="admin-import-btn">
                <Upload size={16} />
                <span>Importar JSON</span>
                <input
                  type="file"
                  accept="application/json"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    void handleImportBackup(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            </>
          )}
          <Link to="/">
            <ExternalLink size={16} />
            <span>Ver sitio público</span>
          </Link>
          <button onClick={onLogout}>
            <LogOut size={16} />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <div className="admin-body">
        <header className="admin-header">
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <button
              className="sidebar-trigger"
              aria-label="Alternar menú lateral"
              onClick={() => setSidebarOpen((v) => !v)}
            >
              <Menu size={20} />
            </button>
            <div>
              <h1>{TAB_META[tab].label}</h1>
              <small>{TAB_META[tab].description}</small>
            </div>
          </div>
          <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
            <button
              className="button-secondary"
              onClick={() => onRefresh()}
              disabled={isFetching}
              title="Actualizar contenidos"
            >
              <RefreshCw size={16} />
              {isFetching ? "Actualizando…" : "Actualizar"}
            </button>
            {tab !== "messages" && (
              <button
                className="button-primary"
                onClick={() => {
                  setFeedback(null);
                  setEditing({ mode: "create" });
                }}
              >
                <Plus size={18} />
                Nuevo {TAB_META[tab].singular}
              </button>
            )}
          </div>
        </header>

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

        {editing && tab !== "messages" && (
          <AdminEditor
            key={editing.mode === "edit" ? editing.record.id : `new-${tab}`}
            table={tab}
            {...(editing.mode === "edit" ? { record: editing.record } : {})}
            signedUrls={mergedSignedUrls}
            onSignedUrl={(path, url) => setLocalSignedUrls((prev) => ({ ...prev, [path]: url }))}
            onSaved={(msg) => {
              setEditing(null);
              setFeedback({ type: "success", text: msg });
              void queryClient.invalidateQueries({ queryKey: ["public-content"] });
              onRefresh();
            }}
            onCancel={() => setEditing(null)}
          />
        )}

        <div className="admin-toolbar">
          <div className="admin-search-bar">
            <Search size={17} />
            <input
              type="search"
              aria-label={`Buscar en ${TAB_META[tab].label}`}
              placeholder={`Buscar en ${TAB_META[tab].label.toLowerCase()}…`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => setSearchQuery("")}
              >
                <X size={16} />
              </button>
            )}
          </div>
          {tab !== "messages" && (
            <div className="admin-status-filters" role="group" aria-label="Filtrar por estado">
              {(
                [
                  ["all", "Todos"],
                  ["published", "Publicados"],
                  ["scheduled", "Programados"],
                  ["draft", "Borradores"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`filter-button ${statusFilter === value ? "selected" : ""}`}
                  onClick={() => setStatusFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {tab === "messages" ? (
          <div className="admin-list">
            {filteredMessages.length === 0 ? (
              <div className="empty-note">
                {searchQuery
                  ? "No encontramos mensajes con esa búsqueda."
                  : "Todavía no hay mensajes en la bandeja de entrada."}
              </div>
            ) : (
              filteredMessages.map((msg) => (
                <article key={msg.id} className="admin-row admin-message">
                  <div>
                    <div className="admin-badges" style={{ marginBottom: "6px" }}>
                      <span className="admin-status draft">{msg.reason}</span>
                      <span className="admin-status">{dateTimeLabel(msg.created_at)}</span>
                    </div>
                    <h3>{msg.name}</h3>
                    <a href={`mailto:${msg.email}`}>{msg.email}</a>
                    <p className="message-body">{msg.message}</p>
                  </div>
                  <div className="admin-row-actions">
                    <a
                      href={`mailto:${msg.email}?subject=${encodeURIComponent(`Re: ${msg.reason} · Uniendo Barrios`)}`}
                      title="Responder por correo"
                      aria-label={`Responder por correo a ${msg.name}`}
                    >
                      <ExternalLink size={16} />
                    </a>
                    {confirmDeleteId === msg.id ? (
                      <div className="admin-confirm-inline">
                        <button
                          className="confirm-yes"
                          disabled={deleteMutation.isPending}
                          onClick={() =>
                            deleteMutation.mutate({ table: "contact_submissions", id: msg.id })
                          }
                        >
                          Confirmar
                        </button>
                        <button onClick={() => setConfirmDeleteId(null)}>Cancelar</button>
                      </div>
                    ) : (
                      <button
                        className="danger"
                        title="Eliminar mensaje"
                        aria-label={`Eliminar mensaje de ${msg.name}`}
                        onClick={() => setConfirmDeleteId(msg.id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        ) : (
          <div className="admin-list">
            {filteredRecords.length === 0 ? (
              <div className="empty-note">
                {searchQuery
                  ? "No encontramos registros con esa búsqueda."
                  : `Aún no hay elementos en ${TAB_META[tab].label.toLowerCase()}. Crea el primero con el botón superior.`}
              </div>
            ) : (
              filteredRecords.map((rec, idx) => {
                const thumb = resolvePreviewUrl(rec.image, mergedSignedUrls);
                const publicPath =
                  rec.status === "published" && rec.slug
                    ? tab === "events"
                      ? `/eventos/${rec.slug}`
                      : tab === "news"
                        ? `/noticias/${rec.slug}`
                        : null
                    : null;

                return (
                  <article key={rec.id} className="admin-row">
                    <div className="admin-row-main">
                      {thumb && <img src={thumb} alt="" className="admin-thumb" loading="lazy" />}
                      <div style={{ minWidth: 0 }}>
                        <h3>
                          {rec.emoji ? `${rec.emoji} ` : ""}
                          {rec.title}
                        </h3>
                        <p>
                          {tab === "events" &&
                            `${rec.event_date ? dateLabel(rec.event_date) : ""} ${rec.event_time ? `· ${rec.event_time} h` : ""} · ${rec.location || "Paipote"}`}
                          {tab === "banners" && (rec.label || rec.body?.slice(0, 90) || "")}
                          {tab === "news" &&
                            `${rec.category || "Comunidad"} · ${dateLabel(rec.publish_at)}${rec.gallery?.length ? ` · ${rec.gallery.length} fotos` : ""}`}
                          {tab === "videos" && (rec.youtube_url || "Sin enlace de YouTube")}
                          {tab === "collaborators" && (rec.category || "Aliado comunitario")}
                        </p>
                        <div className="admin-badges">
                          {rec.status === "published" && Date.parse(rec.publish_at) > nowMs ? (
                            <span className="admin-status scheduled">
                              <Clock3 size={12} /> Programado · {dateTimeLabel(rec.publish_at)}
                            </span>
                          ) : (
                            <span
                              className={`admin-status ${rec.status === "published" ? "published" : "draft"}`}
                            >
                              {rec.status === "published" ? "Publicado" : "Borrador"}
                            </span>
                          )}
                          {tab === "banners" && rec.active === false && (
                            <span className="admin-status">Inactivo</span>
                          )}
                          <span className="admin-status">Orden: {rec.sort_order}</span>
                        </div>
                      </div>
                    </div>

                    <div className="admin-row-actions">
                      {!searchQuery && statusFilter === "all" && allRecords.length > 1 && (
                        <>
                          <button
                            title="Subir orden"
                            aria-label={`Subir ${rec.title}`}
                            disabled={idx === 0 || reorderMutation.isPending}
                            onClick={() => handleMove(tab, allRecords, idx, -1)}
                          >
                            <ArrowUp size={15} />
                          </button>
                          <button
                            title="Bajar orden"
                            aria-label={`Bajar ${rec.title}`}
                            disabled={idx === allRecords.length - 1 || reorderMutation.isPending}
                            onClick={() => handleMove(tab, allRecords, idx, 1)}
                          >
                            <ArrowDown size={15} />
                          </button>
                        </>
                      )}
                      <button
                        title={rec.status === "published" ? "Pasar a borrador" : "Publicar ahora"}
                        aria-label={
                          rec.status === "published"
                            ? `Pasar ${rec.title} a borrador`
                            : `Publicar ${rec.title}`
                        }
                        disabled={quickToggleMutation.isPending}
                        onClick={() => handleQuickToggle(tab, rec)}
                      >
                        {rec.status === "published" ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                      {publicPath && (
                        <a
                          href={publicPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Ver publicación en el sitio"
                          aria-label={`Ver ${rec.title} en el sitio`}
                        >
                          <ExternalLink size={16} />
                        </a>
                      )}
                      <button
                        title="Editar"
                        aria-label={`Editar ${rec.title}`}
                        onClick={() => {
                          setFeedback(null);
                          setConfirmDeleteId(null);
                          setEditing({ mode: "edit", record: rec });
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        <Pencil size={16} />
                      </button>
                      {confirmDeleteId === rec.id ? (
                        <div className="admin-confirm-inline">
                          <button
                            className="confirm-yes"
                            disabled={deleteMutation.isPending}
                            onClick={() => deleteMutation.mutate({ table: tab, id: rec.id })}
                          >
                            Confirmar
                          </button>
                          <button onClick={() => setConfirmDeleteId(null)}>Cancelar</button>
                        </div>
                      ) : (
                        <button
                          className="danger"
                          title="Eliminar"
                          aria-label={`Eliminar ${rec.title}`}
                          onClick={() => setConfirmDeleteId(rec.id)}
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
        )}
      </div>
    </div>
  );
}

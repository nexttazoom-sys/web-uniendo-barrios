import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import {
  LogOut,
  Plus,
  Search,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import {
  ECONOMIC_SECTORS,
  fetchMyEconomicAds,
  fetchPublicEconomicos,
  getGoogleAuthState,
  signOutGmail,
  type EconomicAd,
  type EconomicUserProfile,
} from "@/lib/economicos";
import { pageHead } from "@/lib/community";
import { FinalCTA } from "@/components/community/site";
import {
  CategoryIcon,
  EconomicAdCard,
  EconomicAdFormModal,
  GmailLoginModal,
  MyAdsPanel,
} from "@/components/community/economicos";

export const Route = createFileRoute("/economicos/")({
  validateSearch: z.object({
    q: z.string().optional(),
    categoria: z.string().optional(),
    sector: z.string().optional(),
    orden: z.enum(["recientes", "menor_precio", "mayor_precio"]).optional(),
    vista: z.enum(["todos", "mis_avisos"]).optional(),
    pagina: z.number().optional(),
    oauth: z.string().optional(),
  }),
  component: EconomicosPortal,
  head: () =>
    pageHead(
      "Los Económicos de Uniendo Barrios · Clasificados Paipote, Copiapó y Tierra Amarilla",
      "Avisos clasificados comunitarios gratuitos para Estación Paipote, Paipote, Copiapó y Tierra Amarilla. Publica gratis con Gmail y contacta directo por WhatsApp.",
    ),
});

function EconomicosPortal() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();

  const [user, setUser] = useState<EconomicUserProfile | null>(null);
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(false);
  const [showGmailModal, setShowGmailModal] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [editingAd, setEditingAd] = useState<EconomicAd | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getGoogleAuthState()
      .then((state) => {
        if (!mounted) return;
        setUser(state.user);
        setGoogleOAuthConfigured(state.googleOAuthConfigured);
      })
      .catch(() => {
        if (mounted) setUser(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (search.oauth === "ok") {
      setToast("¡Sesión iniciada con tu cuenta Gmail! Ya puedes publicar y gestionar tus avisos.");
    } else if (search.oauth === "error") {
      setToast("No pudimos completar el inicio de sesión con Google. Inténtalo nuevamente.");
    } else if (search.oauth === "pending") {
      setShowGmailModal(true);
    }
  }, [search.oauth]);

  const portalQuery = useQuery({
    queryKey: ["public-economicos"],
    queryFn: () => fetchPublicEconomicos(),
  });

  const myAdsQuery = useQuery({
    queryKey: ["my-economic-ads", user?.id],
    queryFn: () => fetchMyEconomicAds(),
    enabled: Boolean(user?.id),
  });

  const categories = portalQuery.data?.categories ?? [];
  const allAds = portalQuery.data?.ads ?? [];
  const catById = new Map(categories.map((c) => [c.id, c]));
  const catBySlug = new Map(categories.map((c) => [c.slug, c]));

  const activeCategory = search.categoria ? catBySlug.get(search.categoria) : undefined;
  const q = (search.q ?? "").trim().toLowerCase();
  const sortMode = search.orden ?? "recientes";
  const showingMine = search.vista === "mis_avisos" && Boolean(user);

  const featuredAds = allAds.filter((a) => a.is_featured);

  const filteredRegularAds = allAds
    .filter((ad) => {
      if (ad.is_featured) return false;
      if (activeCategory && ad.category_id !== activeCategory.id) return false;
      if (search.sector && ad.sector !== search.sector) return false;
      if (q) {
        const catName = catById.get(ad.category_id)?.name ?? "";
        const hay = `${ad.title} ${ad.description} ${ad.sector} ${catName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortMode === "menor_precio") {
        const pa = a.price ?? Number.MAX_SAFE_INTEGER;
        const pb = b.price ?? Number.MAX_SAFE_INTEGER;
        return pa - pb || Date.parse(b.created_at) - Date.parse(a.created_at);
      }
      if (sortMode === "mayor_precio") {
        const pa = a.price ?? -1;
        const pb = b.price ?? -1;
        return pb - pa || Date.parse(b.created_at) - Date.parse(a.created_at);
      }
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });

  function handlePublishClick() {
    if (!user) {
      setShowGmailModal(true);
      return;
    }
    setEditingAd(null);
    setShowPublishModal(true);
  }

  function handleRefreshAfterMutation(message: string) {
    setToast(message);
    void queryClient.invalidateQueries({ queryKey: ["public-economicos"] });
    if (user) {
      void queryClient.invalidateQueries({ queryKey: ["my-economic-ads", user.id] });
    }
  }

  const hasFilters = Boolean(q || search.categoria || search.sector);
  const ADS_PER_PAGE = 12;
  const totalPages = Math.ceil(filteredRegularAds.length / ADS_PER_PAGE) || 1;
  const currentPage = Math.max(1, Math.min(totalPages, search.pagina ?? 1));
  const paginatedAds = filteredRegularAds.slice(
    (currentPage - 1) * ADS_PER_PAGE,
    currentPage * ADS_PER_PAGE,
  );

  function goToPage(nextPage: number) {
    void navigate({ search: { ...search, pagina: nextPage, vista: "todos" } });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <>
      {/* HEADER DE ECONÓMICOS */}
      <section className="eco-hero">
        <div className="container">
          <div className="eco-hero-top">
            <div>
              <span className="eco-kicker">CLASIFICADOS COMUNITARIOS GRATUITOS</span>
              <h1>
                LOS ECONÓMICOS DE <em>UNIENDO BARRIOS</em>
                <span className="heading-star">✳</span>
              </h1>
              <p className="eco-hero-subtitle">
                Estación Paipote, Copiapó y Tierra Amarilla · Compra, vende, ofrece tus oficios y
                contacta directo por WhatsApp.
              </p>
            </div>
            <div className="eco-hero-cta">
              <button type="button" className="button-primary" onClick={handlePublishClick}>
                <Plus size={19} />
                Publicar Aviso Gratis
              </button>
              {user ? (
                <div className="eco-user-bar">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt={user.full_name} width="32" height="32" />
                  ) : (
                    <UserCheck size={18} />
                  )}
                  <span>{user.full_name}</span>
                  <button
                    type="button"
                    className={`eco-chip-btn ${showingMine ? "active" : ""}`}
                    onClick={() =>
                      void navigate({
                        search: { ...search, vista: showingMine ? "todos" : "mis_avisos" },
                      })
                    }
                  >
                    Mis Avisos ({myAdsQuery.data?.length ?? 0})
                  </button>
                  <button
                    type="button"
                    className="eco-chip-btn"
                    title="Cerrar sesión Gmail"
                    onClick={async () => {
                      await signOutGmail();
                      setUser(null);
                      void navigate({ search: { ...search, vista: "todos" } });
                    }}
                  >
                    <LogOut size={14} />
                    Salir
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="eco-signin-link"
                  onClick={() => setShowGmailModal(true)}
                >
                  ¿Ya publicaste? Ingresa con Gmail para ver <strong>Mis Avisos</strong>
                </button>
              )}
            </div>
          </div>

          {/* BUSCADOR + FILTRO DE SECTOR Y ORDEN */}
          <div className="eco-search-bar">
            <div className="eco-search-input-wrap">
              <Search size={19} />
              <input
                type="search"
                aria-label="Buscar en Los Económicos"
                placeholder="Buscar autos, arriendos, gasfitería, empleos, empanadas…"
                value={search.q ?? ""}
                onChange={(e) =>
                  void navigate({
                    search: { ...search, q: e.target.value, pagina: 1, vista: "todos" },
                    replace: true,
                  })
                }
              />
              {search.q && (
                <button
                  type="button"
                  aria-label="Limpiar búsqueda"
                  onClick={() =>
                    void navigate({ search: { ...search, q: undefined, pagina: 1 }, replace: true })
                  }
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <select
              aria-label="Filtrar por sector"
              className="eco-select"
              value={search.sector ?? ""}
              onChange={(e) =>
                void navigate({
                  search: {
                    ...search,
                    sector: e.target.value || undefined,
                    pagina: 1,
                    vista: "todos",
                  },
                  replace: true,
                })
              }
            >
              <option value="">Todos los sectores</option>
              {ECONOMIC_SECTORS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Ordenar avisos"
              className="eco-select"
              value={sortMode}
              onChange={(e) =>
                void navigate({
                  search: {
                    ...search,
                    orden: e.target.value as "recientes" | "menor_precio" | "mayor_precio",
                    pagina: 1,
                    vista: "todos",
                  },
                  replace: true,
                })
              }
            >
              <option value="recientes">Más recientes</option>
              <option value="menor_precio">Menor precio</option>
              <option value="mayor_precio">Mayor precio</option>
            </select>
          </div>

          {/* BARRA DE CATEGORÍAS CON ÍCONOS */}
          <nav className="eco-categories-bar" aria-label="Categorías de Económicos">
            <button
              type="button"
              className={`eco-cat-btn ${!search.categoria && !showingMine ? "active" : ""}`}
              onClick={() =>
                void navigate({
                  search: { ...search, categoria: undefined, pagina: 1, vista: "todos" },
                  replace: true,
                })
              }
            >
              <Sparkles size={16} />
              <span>Todas</span>
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`eco-cat-btn ${search.categoria === cat.slug && !showingMine ? "active" : ""}`}
                onClick={() =>
                  void navigate({
                    search: { ...search, categoria: cat.slug, pagina: 1, vista: "todos" },
                    replace: true,
                  })
                }
              >
                <CategoryIcon name={cat.icon} size={16} />
                <span>{cat.name}</span>
              </button>
            ))}
          </nav>
        </div>
      </section>

      <div className="container page-content">
        {toast && (
          <div className="admin-alert success" role="status" style={{ marginBottom: "22px" }}>
            <span>{toast}</span>
            <button
              type="button"
              aria-label="Cerrar notificación"
              style={{ background: "transparent", border: 0 }}
              onClick={() => setToast(null)}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {showingMine && user ? (
          <MyAdsPanel
            user={user}
            ads={myAdsQuery.data ?? []}
            categories={categories}
            onNewAd={() => {
              setEditingAd(null);
              setShowPublishModal(true);
            }}
            onEditAd={(ad) => {
              setEditingAd(ad);
              setShowPublishModal(true);
            }}
            onChanged={handleRefreshAfterMutation}
          />
        ) : (
          <>
            {/* SECCIÓN DESTACADOS (SIEMPRE FIJA ARRIBA, SIN REPETIRSE ABAJO) */}
            {featuredAds.length > 0 && (
              <section className="eco-featured-section" aria-label="Avisos destacados">
                <div className="eco-section-head">
                  <span className="eco-featured-label">★ DESTACADOS POR UNIENDO BARRIOS</span>
                </div>
                <div className="eco-ads-grid eco-featured-grid">
                  {featuredAds.map((ad) => (
                    <EconomicAdCard
                      key={ad.id}
                      ad={ad}
                      {...(catById.get(ad.category_id)
                        ? { category: catById.get(ad.category_id)! }
                        : {})}
                      featuredLayout
                    />
                  ))}
                </div>
              </section>
            )}

            {/* GRILLA PRINCIPAL DE AVISOS (EXCLUSIVAMENTE AVISOS NO DESTACADOS) */}
            <section aria-label="Listado de avisos económicos">
              <div className="eco-list-header">
                <h2>
                  {activeCategory ? activeCategory.name.toUpperCase() : "TODOS LOS AVISOS"}{" "}
                  <em>({filteredRegularAds.length})</em>
                </h2>
                {hasFilters && (
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() =>
                      void navigate({
                        search: { orden: "recientes", pagina: 1, vista: "todos" },
                        replace: true,
                      })
                    }
                  >
                    <X size={16} />
                    Limpiar filtros
                  </button>
                )}
              </div>

              {portalQuery.isPending ? (
                <p className="empty-note">Cargando clasificados locales…</p>
              ) : filteredRegularAds.length === 0 ? (
                <div className="empty-feature-card">
                  <h2>NO ENCONTRAMOS AVISOS CON ESOS FILTROS</h2>
                  <p>
                    Prueba otra categoría o sector, o sé el primero en publicar gratis en esta
                    sección para Estación Paipote, Copiapó y Tierra Amarilla.
                  </p>
                  <div className="empty-feature-actions">
                    <button type="button" className="button-primary" onClick={handlePublishClick}>
                      <Plus size={18} />
                      Publicar Aviso Gratis
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="eco-ads-grid">
                    {paginatedAds.map((ad) => (
                      <EconomicAdCard
                        key={ad.id}
                        ad={ad}
                        {...(catById.get(ad.category_id)
                          ? { category: catById.get(ad.category_id)! }
                          : {})}
                      />
                    ))}
                  </div>
                  {filteredRegularAds.length > ADS_PER_PAGE && (
                    <div className="pagination" aria-label="Paginación de avisos">
                      {currentPage > 1 && (
                        <button
                          type="button"
                          className="button-secondary"
                          onClick={() => goToPage(currentPage - 1)}
                        >
                          Anterior
                        </button>
                      )}
                      <span>
                        Página {currentPage} de {totalPages}
                      </span>
                      {currentPage < totalPages && (
                        <button
                          type="button"
                          className="button-secondary"
                          onClick={() => goToPage(currentPage + 1)}
                        >
                          Siguiente
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          </>
        )}
      </div>

      <FinalCTA />

      <GmailLoginModal
        open={showGmailModal}
        googleOAuthConfigured={googleOAuthConfigured}
        onClose={() => setShowGmailModal(false)}
      />

      {user && showPublishModal && (
        <EconomicAdFormModal
          open={showPublishModal}
          categories={categories}
          {...(editingAd ? { initialAd: editingAd } : {})}
          onClose={() => {
            setShowPublishModal(false);
            setEditingAd(null);
          }}
          onSaved={(msg) => {
            setShowPublishModal(false);
            setEditingAd(null);
            handleRefreshAfterMutation(msg);
          }}
        />
      )}
    </>
  );
}

-- =====================================================================
-- 004_entrepreneurs.sql
-- Tabla de reportajes locales de Emprendedores (/emprendedores)
-- Compatible con Supabase (PostgreSQL + RLS + has_role)
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.entrepreneurs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  body text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Emprendimiento local',
  youtube_url text NOT NULL DEFAULT '',
  image text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  publish_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_entrepreneurs_status_publish
  ON public.entrepreneurs (status, publish_at DESC, sort_order ASC);

CREATE INDEX IF NOT EXISTS idx_entrepreneurs_slug
  ON public.entrepreneurs (slug);

ALTER TABLE public.entrepreneurs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "entrepreneurs_public_read" ON public.entrepreneurs;
CREATE POLICY "entrepreneurs_public_read"
  ON public.entrepreneurs
  FOR SELECT
  USING (status = 'published' AND publish_at <= now());

DROP POLICY IF EXISTS "entrepreneurs_admin_all" ON public.entrepreneurs;
CREATE POLICY "entrepreneurs_admin_all"
  ON public.entrepreneurs
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

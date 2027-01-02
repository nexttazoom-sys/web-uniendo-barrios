-- =====================================================================
-- 005_economicos.sql
-- Portal "Los Económicos de Uniendo Barrios"
-- Estación Paipote, Paipote, Copiapó y Tierra Amarilla
-- Incluye: profiles (Google OAuth + roles), economic_categories,
--          economic_ads, economic_ad_reports, bucket Storage 'economicos',
--          triggers automáticos y políticas RLS completas.
-- =====================================================================

-- 1. Evolución segura de public.profiles (compatible con 001_schema_rls.sql y Google OAuth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE,
  email text,
  full_name text,
  avatar_url text,
  role text NOT NULL DEFAULT 'usuario' CHECK (role IN ('usuario', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ALTER COLUMN username DROP NOT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'usuario';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

DO $$ BEGIN
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check CHECK (role IN ('usuario', 'admin'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Sincronizar administradores existentes de user_roles hacia profiles.role
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'user_roles'
  ) THEN
    UPDATE public.profiles p
    SET role = 'admin'
    FROM public.user_roles ur
    WHERE ur.user_id = p.id AND ur.role::text = 'admin';
  END IF;
END $$;

-- Función auxiliar para validar rol admin sin recursión RLS
CREATE OR REPLACE FUNCTION public.is_economic_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = _user_id AND role = 'admin'
    )
    OR EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role::text = 'admin'
    );
$$;

REVOKE ALL ON FUNCTION public.is_economic_admin(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.is_economic_admin(uuid) TO anon, authenticated, service_role;

-- Trigger automático al registrarse / iniciar sesión por primera vez con Google (Gmail)
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_avatar text;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(COALESCE(NEW.email, 'vecino'), '@', 1)
  );
  v_avatar := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'avatar_url'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'picture'), '')
  );

  INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
  VALUES (NEW.id, NEW.email, v_name, v_avatar, 'usuario')
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(EXCLUDED.email, public.profiles.email),
        full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
        avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Evitar que un usuario normal escale su propio rol a admin
CREATE OR REPLACE FUNCTION public.guard_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND auth.role() <> 'service_role'
     AND NOT public.is_economic_admin(auth.uid()) THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar el rol de usuario.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_role ON public.profiles;
CREATE TRIGGER trg_guard_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role();

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO anon;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_self ON public.profiles;
DROP POLICY IF EXISTS profiles_public_author_read ON public.profiles;
DROP POLICY IF EXISTS profiles_self_update ON public.profiles;

-- Lectura de perfil propio, admin o nombre/avatar de anunciantes con avisos aprobados
CREATE POLICY profiles_self
  ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR public.is_economic_admin((SELECT auth.uid()))
  );

CREATE POLICY profiles_self_update
  ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()) OR public.is_economic_admin((SELECT auth.uid())))
  WITH CHECK (id = (SELECT auth.uid()) OR public.is_economic_admin((SELECT auth.uid())));

-- 2. Categorías de Económicos
CREATE TABLE IF NOT EXISTS public.economic_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(trim(name)) BETWEEN 2 AND 60),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  icon text NOT NULL DEFAULT 'tag',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.economic_categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.economic_categories TO authenticated;
GRANT ALL ON public.economic_categories TO service_role;
ALTER TABLE public.economic_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS economic_categories_public_read ON public.economic_categories;
CREATE POLICY economic_categories_public_read
  ON public.economic_categories
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS economic_categories_admin_write ON public.economic_categories;
CREATE POLICY economic_categories_admin_write
  ON public.economic_categories
  FOR ALL TO authenticated
  USING (public.is_economic_admin((SELECT auth.uid())))
  WITH CHECK (public.is_economic_admin((SELECT auth.uid())));

-- Categorías iniciales obligatorias (idempotente)
INSERT INTO public.economic_categories (name, slug, icon, sort_order)
VALUES
  ('Vehículos', 'vehiculos', 'car', 0),
  ('Propiedades y Arriendos', 'propiedades-y-arriendos', 'home', 1),
  ('Empleos', 'empleos', 'briefcase', 2),
  ('Servicios y Oficios', 'servicios-y-oficios', 'wrench', 3),
  ('Compra y Venta', 'compra-y-venta', 'shopping-bag', 4),
  ('Emprendimientos Locales', 'emprendimientos-locales', 'store', 5),
  ('Mascotas', 'mascotas', 'paw-print', 6),
  ('Otros', 'otros', 'tag', 7)
ON CONFLICT (slug) DO NOTHING;

-- 3. Tipo enum y tabla principal public.economic_ads
DO $$ BEGIN
  CREATE TYPE public.economic_ad_status AS ENUM (
    'pendiente',
    'aprobado',
    'pausado',
    'rechazado'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.economic_ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.economic_categories(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 80),
  description text NOT NULL CHECK (char_length(trim(description)) BETWEEN 10 AND 3000),
  price numeric(12, 0) CHECK (price IS NULL OR price >= 0),
  sector text NOT NULL CHECK (
    sector IN ('Estación Paipote', 'Paipote', 'Copiapó', 'Tierra Amarilla')
  ),
  contact_phone text NOT NULL CHECK (contact_phone ~ '^\+569[0-9]{8}$'),
  images text[] NOT NULL DEFAULT '{}' CHECK (cardinality(images) <= 3),
  status public.economic_ad_status NOT NULL DEFAULT 'pendiente',
  is_featured boolean NOT NULL DEFAULT false,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_economic_ads_public_listing
  ON public.economic_ads (status, is_featured DESC, created_at DESC)
  WHERE status = 'aprobado';

CREATE INDEX IF NOT EXISTS idx_economic_ads_category_sector
  ON public.economic_ads (category_id, sector, status);

CREATE INDEX IF NOT EXISTS idx_economic_ads_user
  ON public.economic_ads (user_id, created_at DESC);

-- Trigger updated_at y protección de campos exclusivos de admin
CREATE OR REPLACE FUNCTION public.economic_ads_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();

  IF auth.role() <> 'service_role' AND NOT public.is_economic_admin(auth.uid()) THEN
    -- Un usuario común no puede destacar su propio aviso ni aprobarse un aviso pendiente/rechazado
    NEW.is_featured := OLD.is_featured;
    IF OLD.status IN ('pendiente', 'rechazado') AND NEW.status = 'aprobado' THEN
      NEW.status := 'pendiente';
    END IF;
    -- Si edita el contenido de un aviso rechazado, vuelve a revisión pendiente
    IF OLD.status = 'rechazado' AND (
      NEW.title IS DISTINCT FROM OLD.title OR
      NEW.description IS DISTINCT FROM OLD.description
    ) THEN
      NEW.status := 'pendiente';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_economic_ads_before_update ON public.economic_ads;
CREATE TRIGGER trg_economic_ads_before_update
  BEFORE UPDATE ON public.economic_ads
  FOR EACH ROW EXECUTE FUNCTION public.economic_ads_before_update();

-- Permitir lectura pública de nombre y avatar solo de anunciantes con avisos aprobados
CREATE POLICY profiles_public_author_read
  ON public.profiles
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.economic_ads a
      WHERE a.user_id = public.profiles.id
        AND a.status = 'aprobado'
        AND a.expires_at > now()
    )
  );

-- Permisos y RLS para public.economic_ads
GRANT SELECT ON public.economic_ads TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.economic_ads TO authenticated;
GRANT ALL ON public.economic_ads TO service_role;
ALTER TABLE public.economic_ads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS economic_ads_public_read ON public.economic_ads;
CREATE POLICY economic_ads_public_read
  ON public.economic_ads
  FOR SELECT TO anon, authenticated
  USING (status = 'aprobado' AND expires_at > now());

DROP POLICY IF EXISTS economic_ads_owner_read ON public.economic_ads;
CREATE POLICY economic_ads_owner_read
  ON public.economic_ads
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS economic_ads_owner_insert ON public.economic_ads;
CREATE POLICY economic_ads_owner_insert
  ON public.economic_ads
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND is_featured = false
    AND status IN ('pendiente', 'aprobado')
  );

DROP POLICY IF EXISTS economic_ads_owner_update ON public.economic_ads;
CREATE POLICY economic_ads_owner_update
  ON public.economic_ads
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS economic_ads_owner_delete ON public.economic_ads;
CREATE POLICY economic_ads_owner_delete
  ON public.economic_ads
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS economic_ads_admin_all ON public.economic_ads;
CREATE POLICY economic_ads_admin_all
  ON public.economic_ads
  FOR ALL TO authenticated
  USING (public.is_economic_admin((SELECT auth.uid())))
  WITH CHECK (public.is_economic_admin((SELECT auth.uid())));

-- 4. Reportes ciudadanos de avisos (botón "Reportar aviso")
CREATE TABLE IF NOT EXISTS public.economic_ad_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_id uuid NOT NULL REFERENCES public.economic_ads(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 120),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 1000),
  reporter_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT INSERT ON public.economic_ad_reports TO anon, authenticated;
GRANT SELECT, DELETE ON public.economic_ad_reports TO authenticated;
GRANT ALL ON public.economic_ad_reports TO service_role;
ALTER TABLE public.economic_ad_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS economic_reports_insert ON public.economic_ad_reports;
CREATE POLICY economic_reports_insert
  ON public.economic_ad_reports
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS economic_reports_admin_all ON public.economic_ad_reports;
CREATE POLICY economic_reports_admin_all
  ON public.economic_ad_reports
  FOR ALL TO authenticated
  USING (public.is_economic_admin((SELECT auth.uid())))
  WITH CHECK (public.is_economic_admin((SELECT auth.uid())));

-- 5. Bucket de Storage 'economicos' (hasta 3 imágenes por aviso)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'economicos',
  'economicos',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS economicos_public_read ON storage.objects;
CREATE POLICY economicos_public_read
  ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'economicos');

DROP POLICY IF EXISTS economicos_user_upload ON storage.objects;
CREATE POLICY economicos_user_upload
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'economicos'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.is_economic_admin((SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS economicos_user_delete ON storage.objects;
CREATE POLICY economicos_user_delete
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'economicos'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.is_economic_admin((SELECT auth.uid()))
    )
  );

-- =====================================================================
-- 002_storage_community_media.sql
-- Bucket de Storage y políticas RLS para imágenes del sitio
-- =====================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'community-media',
  'community-media',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS media_public_read ON storage.objects;
CREATE POLICY media_public_read
  ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'community-media');

DROP POLICY IF EXISTS media_admin_insert ON storage.objects;
CREATE POLICY media_admin_insert
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'community-media'
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  );

DROP POLICY IF EXISTS media_admin_update ON storage.objects;
CREATE POLICY media_admin_update
  ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'community-media'
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  )
  WITH CHECK (
    bucket_id = 'community-media'
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  );

DROP POLICY IF EXISTS media_admin_delete ON storage.objects;
CREATE POLICY media_admin_delete
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'community-media'
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'))
  );

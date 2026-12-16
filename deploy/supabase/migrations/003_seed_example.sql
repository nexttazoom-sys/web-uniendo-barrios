-- =====================================================================
-- 003_seed_example.sql
-- Datos iniciales de ejemplo para Agrupación Cultural Uniendo Barrios
-- =====================================================================

INSERT INTO public.banners (title, label, body, link, emoji, image, status, publish_at, sort_order)
SELECT * FROM (
  VALUES
    (
      'Rescatando la memoria de Paipote',
      'ENCUENTRO COMUNITARIO',
      'Conociendo y rescatando la memoria, la historia y la identidad de Paipote. Juntos reconociéndolos en la historia.',
      '/eventos/rescatando-la-memoria-de-paipote',
      '',
      '/images/afiche-paipote.jpg',
      'published',
      '2026-01-01T12:00:00Z'::timestamptz,
      0
    ),
    (
      'Inscripciones abiertas: Cursos y Talleres 2027',
      'APRENDEMOS EN COMUNIDAD',
      'Nuevas oportunidades para crear, aprender y compartir en música, danza, arte, teatro y deporte en Paipote.',
      '/eventos',
      '🎭',
      '/images/og-banner.jpg',
      'published',
      '2026-01-01T12:00:00Z'::timestamptz,
      1
    ),
    (
      'Oferta de temporada',
      'SÚMATE A UNIENDO BARRIOS',
      'Promociones especiales para familias y grupos en nuestros talleres comunitarios. ¡Cupos limitados!',
      '/contacto',
      '🎁',
      '/images/og-banner.jpg',
      'published',
      '2026-01-01T12:00:00Z'::timestamptz,
      2
    )
) AS v(title, label, body, link, emoji, image, status, publish_at, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.banners);

INSERT INTO public.events (title, slug, body, category, event_date, event_time, location, image, sponsors, status, publish_at)
VALUES (
  'Rescatando la memoria de Paipote',
  'rescatando-la-memoria-de-paipote',
  'Conociendo y rescatando la memoria, la historia y la identidad de Paipote. Juntos reconociéndolos en la historia. Te esperamos para compartir un encuentro comunitario.',
  'Encuentro comunitario',
  '2026-12-28',
  '19:00',
  'Centro Comunitario, Paipote',
  '/images/afiche-paipote.jpg',
  'Kinross',
  'published',
  '2026-01-01T12:00:00Z'
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.news (title, slug, body, category, image, status, publish_at)
VALUES (
  'Un encuentro con la memoria de nuestro Paipote',
  'un-encuentro-con-la-memoria',
  'Este 28 de diciembre nos reunimos en el Centro Comunitario para reconocer nuestra historia y compartir la identidad que nos une. El encuentro cuenta con el auspicio de **Kinross**.',
  'Cultura',
  '/images/afiche-paipote.jpg',
  'published',
  '2026-12-09T12:00:00Z'
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.collaborators (title, category, status, publish_at, sort_order)
SELECT * FROM (
  VALUES
    ('Kalambrester United Fútbol Club', 'Agrupación fundadora', 'published', '2026-01-01T12:00:00Z'::timestamptz, 0),
    ('Kinross', 'Auspiciador', 'published', '2026-01-01T12:00:00Z'::timestamptz, 1)
) AS v(title, category, status, publish_at, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.collaborators);

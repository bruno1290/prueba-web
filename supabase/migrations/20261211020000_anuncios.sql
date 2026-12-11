-- Sección Anuncios del panel: reels, carruseles, posts e historias que Bruno crea y usa.
CREATE TABLE IF NOT EXISTS ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  title text NOT NULL,
  kind text NOT NULL DEFAULT 'reel' CHECK (kind IN ('reel', 'carrusel', 'post', 'historia')),
  status text NOT NULL DEFAULT 'borrador' CHECK (status IN ('borrador', 'listo', 'publicado', 'pagado', 'pausado', 'archivado')),
  platform text NOT NULL DEFAULT 'Instagram',
  caption text,
  -- [{ "src": "/anuncios/x.mp4" | "storage:<ruta en bucket ads>", "type": "video" | "image", "name": "..." }]
  media jsonb NOT NULL DEFAULT '[]'::jsonb,
  cover text,
  pinned boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 100,
  published_at date,
  post_url text,
  budget int,
  spend int,
  reach int,
  clicks int,
  messages int,
  notes text
);
ALTER TABLE ads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin todo ads" ON ads;
CREATE POLICY "admin todo ads" ON ads FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Archivos subidos desde el panel (bucket privado; se muestran con enlaces firmados).
INSERT INTO storage.buckets (id, name, public) VALUES ('ads', 'ads', false) ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "admin lee ads" ON storage.objects;
DROP POLICY IF EXISTS "admin sube ads" ON storage.objects;
DROP POLICY IF EXISTS "admin edita ads" ON storage.objects;
DROP POLICY IF EXISTS "admin borra ads" ON storage.objects;
CREATE POLICY "admin lee ads" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'ads' AND public.is_admin());
CREATE POLICY "admin sube ads" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'ads' AND public.is_admin());
CREATE POLICY "admin edita ads" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'ads' AND public.is_admin());
CREATE POLICY "admin borra ads" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'ads' AND public.is_admin());

-- Primeros anuncios (archivos en public/anuncios del sitio).
INSERT INTO ads (title, kind, status, caption, media, cover, pinned, sort_order, notes)
SELECT * FROM (VALUES
  ('Reel GTA VI: tu iPhone en el cajón', 'reel', 'listo',
   '¿Cuántos GTA VI perdiste por dejar tu iPhone en el cajón? 🎮📦' || E'\n\n' || 'Mientras más esperas, menos te pagan.' || E'\n\n' || 'Cotiza gratis por DM o en dropped.cl 📲' || E'\n\n' || '#SácaloDelCajón #GTAVI #GTA6 #VendeTuIphone #IphoneChile #IphoneUsado',
   '[{"src":"/anuncios/reel-gta-vi.mp4","type":"video","name":"reel-gta-vi.mp4"}]'::jsonb,
   '/anuncios/reel-gta-vi.jpg', true, 1, 'Versión master (36 s).'),
  ('Reel Marketplace vs Dropped', 'reel', 'listo',
   'Vender en Marketplace es un regateo eterno, comprobantes falsos y desconocidos que te quieren estafar. En Dropped te compro yo mismo y la plata llega a tu cuenta. Cotiza gratis por DM o en dropped.cl 📲',
   '[{"src":"/anuncios/reel-marketplace-vs-dropped.mp4","type":"video","name":"reel-marketplace-vs-dropped.mp4"}]'::jsonb,
   '/anuncios/reel-marketplace-vs-dropped.jpg', true, 2, 'Versión animada con la voz de Bruno (17,5 s).'),
  ('Carrusel GTA VI: tu iPhone en el cajón', 'carrusel', 'listo',
   '¿Cuántos GTA VI perdiste por dejar tu iPhone en el cajón? 🎮📦' || E'\n\n' || 'Hicimos la cuenta con ventas reales y avisos de iPhone usados en Santiago: en 2 años, un iPhone 14 Pro guardado perdió lo que cuestan casi 2 GTA VI. 💸' || E'\n\n' || 'Mientras más esperas, menos te pagan.' || E'\n\n' || 'Cotiza gratis por DM o en dropped.cl 📲' || E'\n\n' || '*Aprox. Pérdida 2025–2026: ventas reales Dropped + medianas de avisos (batería 80%+). Versiones base de 128 GB (iPhone 11: 64 GB), valores promedio. GTA VI ≈ $92.000, precio promedio en retail de Chile. No estamos afiliados a Rockstar Games.' || E'\n\n' || '#SácaloDelCajón #GTAVI #GTA6 #VendeTuIphone #IphoneChile #IphoneUsado',
   '[{"src":"/anuncios/carrusel-gta-vi-1.jpg","type":"image","name":"lamina-1.jpg"},{"src":"/anuncios/carrusel-gta-vi-2.jpg","type":"image","name":"lamina-2.jpg"},{"src":"/anuncios/carrusel-gta-vi-3.jpg","type":"image","name":"lamina-3.jpg"},{"src":"/anuncios/carrusel-gta-vi-4.jpg","type":"image","name":"lamina-4.jpg"}]'::jsonb,
   '/anuncios/carrusel-gta-vi-1.jpg', true, 3, NULL)
) AS v(title, kind, status, caption, media, cover, pinned, sort_order, notes)
WHERE NOT EXISTS (SELECT 1 FROM ads);

import { createClient } from '@supabase/supabase-js';

// URL y clave pública (anon) del proyecto Supabase "dropped".
// Son públicas por diseño: los datos quedan protegidos por RLS (solo correos en la tabla `admins`).
// Se pueden reemplazar con variables de entorno en Vercel.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || 'https://elsjishqbtmgulevitwm.supabase.co';
const anonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVsc2ppc2hxYnRtZ3VsZXZpdHdtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NzI3NjUsImV4cCI6MjExMjI0ODc2NX0.PX8e4mGPertD_KSoE0mjDO9gDb9KcDwmTyxeiPBFFLA';

export const supabase = createClient(url, anonKey);

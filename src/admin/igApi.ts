import { supabase } from '../lib/supabase';

/** Llama a la Edge Function instagram-api y devuelve el error real que manda en el cuerpo. */
export async function callApi(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('instagram-api', { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const j = ctx ? await ctx.json().catch(() => null) : null;
    throw new Error(j?.error ?? error.message);
  }
  return data;
}

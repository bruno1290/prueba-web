// Tabla de precios de Bruno: qué precio corresponde a una oferta y qué dato falta para saberlo.
// Código puro (sin red) para poder probarlo fuera de Supabase.

export interface PriceRule {
  id: string;
  model: string;
  storage_gb: number | null;
  battery_min: number | null;
  battery_max: number | null;
  box: 'con' | 'sin' | 'cualquiera';
  price: number | null; // null = no compramos
  auto: boolean;
  active: boolean;
}

export interface OfferData {
  model: string;
  storage_gb: number | null;
  battery: number | null;
  has_box: boolean | null;
}

export type Missing = 'capacidad' | 'batería' | 'caja';

export interface Match {
  rule: PriceRule | null;
  /** Datos que faltan para poder aplicar alguna regla del modelo. */
  missing: Missing[];
  /** Hay alguna regla automática para este modelo (vale la pena preguntar lo que falta). */
  autoModel: boolean;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const specificity = (r: PriceRule) =>
  (r.storage_gb != null ? 1 : 0) + (r.battery_min != null ? 1 : 0) + (r.battery_max != null ? 1 : 0) + (r.box !== 'cualquiera' ? 1 : 0);

/** Revisa una regla contra la oferta: 'ok', 'no' o la lista de datos que faltan. */
function check(r: PriceRule, o: OfferData): 'no' | Missing[] {
  const miss: Missing[] = [];
  if (r.storage_gb != null) {
    if (o.storage_gb == null) miss.push('capacidad');
    else if (o.storage_gb !== r.storage_gb) return 'no';
  }
  if (r.battery_min != null || r.battery_max != null) {
    if (o.battery == null) miss.push('batería');
    else if ((r.battery_min != null && o.battery < r.battery_min) || (r.battery_max != null && o.battery > r.battery_max)) return 'no';
  }
  if (r.box !== 'cualquiera') {
    if (o.has_box == null) miss.push('caja');
    else if (o.has_box !== (r.box === 'con')) return 'no';
  }
  return miss;
}

export function matchRule(o: OfferData, rules: PriceRule[]): Match {
  const cands = rules.filter((r) => r.active && norm(r.model) === norm(o.model));
  const autoModel = cands.some((r) => r.auto);
  const full: PriceRule[] = [];
  const missing = new Set<Missing>();
  for (const r of cands) {
    const c = check(r, o);
    if (c === 'no') continue;
    if (c.length === 0) full.push(r);
    else c.forEach((m) => missing.add(m));
  }
  if (full.length) {
    // La más específica; si empatan, el precio más bajo (más prudente). "No compramos" gana siempre.
    full.sort((a, b) => (a.price == null ? -1 : 0) - (b.price == null ? -1 : 0) || specificity(b) - specificity(a) || (a.price ?? 0) - (b.price ?? 0));
    return { rule: full[0], missing: [], autoModel };
  }
  return { rule: null, missing: [...missing], autoModel };
}

// Detalles que hacen que el precio dependa de ver el equipo: nunca se responde solo.
const NEGATED =
  /(?<![\p{L}])(sin|ni|ning[uú]n[ao]?|nunca|nada|no\s+(?:tiene|tengo|ha\s+sido|presenta|hay))\s+(?:[\p{L}]+\s+){0,3}?(triz\w*|golpe\w*|rot[oa]s?|reparad\w*|cambiad\w*|piezas?|detalles?|fallas?|manchas?|rayas?|abierto|bloque\w*)(?:\s+cambiad\w*)?/giu;
const PIEZAS_OK = /piezas?\s+cambiadas?\s*[:\-?]?\s*(ninguna|no|0|nada|cero)\b/gi;
const DAMAGE =
  /triz|quebrad|\brot[oa]s?\b|golpe|piquete|cambiad|reparad|face\s?id|no\s+funciona|\bfalla|bloque|icloud|mancha|pixel|l[ií]neas?\s+en|gen[eé]ric|alternativ|mojad|hinchad|abierto|sin\s+se[ñn]al|parlante|c[aá]mara\s+(mala|con)/i;

export function hasDamage(details: string | null | undefined): boolean {
  if (!details) return false;
  const t = details.replace(PIEZAS_OK, ' ').replace(NEGATED, ' ');
  return DAMAGE.test(t);
}

export const clpText = (n: number) => n.toLocaleString('es-CL').replace(/,/g, '.');

/** Primer nombre del contacto, con mayúscula ("bastian nuñez" → "Bastian"). */
export function firstName(name: string | null | undefined): string {
  const w = (name ?? '').trim().split(/\s+/)[0] ?? '';
  if (!/^[\p{L}]{2,}$/u.test(w)) return '';
  return w[0].toUpperCase() + w.slice(1).toLowerCase();
}

/** Llena una plantilla. Cada párrafo (separado por línea en blanco) se manda como una burbuja aparte. */
export function fillTemplate(tpl: string, vars: Record<string, string>): string[] {
  let t = tpl;
  if (!vars.nombre) t = t.replace(/\s*\{nombre\}/g, '');
  for (const [k, v] of Object.entries(vars)) t = t.split(`{${k}}`).join(v);
  return t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

export function missingText(m: Missing[]): string {
  const words = m.filter((x) => x !== 'caja').map((x) => (x === 'batería' ? 'el % de salud de la batería' : 'la capacidad (GB)'));
  return words.join(' y ');
}

/** Respuesta del cliente a "¿Tienes la caja?". */
export function boxAnswer(text: string): boolean | null {
  const t = text.trim().toLowerCase();
  if (/^(no|nop|nope|noo+)(?![a-zñáéíóú])|no la tengo|no tengo|sin caja/.test(t)) return false;
  if (/^(s[ií]+|sip|claro|obvio|tengo|la tengo)(?![a-zñáéíóú])|s[ií] tengo|con caja|s[ií],? la tengo/.test(t)) return true;
  return null;
}

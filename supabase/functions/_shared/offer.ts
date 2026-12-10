// Lee los DMs de un cliente y saca las ofertas: modelo, capacidad, batería, detalles y precio pedido.
// Es código puro (sin red) para poder probarlo fuera de Supabase.

export interface InMsg {
  mid: string;
  text: string | null;
  sent_at: string;
}

export interface Detected {
  key_mid: string; // primer mensaje donde aparece el equipo (identifica la oferta)
  received_at: string; // fecha (AAAA-MM-DD) de ese mensaje
  model: string;
  storage_gb: number | null;
  battery: number | null;
  details: string | null;
  asking_price: number | null;
  ref_code: string | null;
  source_text: string; // mensajes usados, para la nota
}

const VARIANTS: [RegExp, string][] = [
  [/^pro\s*max$|^promax$/i, 'Pro Max'],
  [/^pro$/i, 'Pro'],
  [/^plus$/i, 'Plus'],
  [/^mini$/i, 'mini'],
  [/^max$/i, 'Max'],
];

function variant(v: string | undefined): string {
  if (!v) return '';
  const t = v.trim().replace(/\s+/g, ' ');
  for (const [re, name] of VARIANTS) if (re.test(t)) return ' ' + name;
  return '';
}

function iphone(num: string, e: string | undefined, v: string | undefined): string | null {
  const n = num.toLowerCase();
  if (n === 'xr') return 'iPhone XR';
  if (n === 'x') return 'iPhone X';
  if (n === 'se') return 'iPhone SE';
  if (n === 'xs') return 'iPhone XS' + (v && /max/i.test(v) ? ' Max' : '');
  const k = Number(n);
  if (!(k >= 7 && k <= 17)) return null;
  if (e && k === 16) return 'iPhone 16e';
  return `iPhone ${k}${variant(v)}`;
}

const VAR = '(pro\\s*max|promax|pro|plus|mini|max)';
const RE_PREFIX = new RegExp(`\\bi\\s?-?phone\\s*(1[0-7]|[7-9]|xr|xs|x|se)\\b(?:\\s*(e)\\b)?\\s*${VAR}?\\b`, 'i');
const RE_PREFIX_GLUED = new RegExp(`\\bi\\s?-?phone\\s*(1[0-7])(e)?${VAR}?\\b`, 'i');
const RE_VARIANT = new RegExp(`\\b(1[1-7])\\s*${VAR}\\b`, 'i');
const RE_16E = /\b(16)(e)\b/i;
const RE_ARTICLE = /\b(?:el|un|mi|modelo:?)\s+(1[1-7])\b(?!\s*(?:%|gb|g\b|gigas|mb|tb|de\s+bater))/i;
const RE_X = /\b(xr|xs\s*max|xs)\b/i;
const RE_IPAD = /\bipad\s*(air|pro|mini)?\b/i;
const RE_MAC = /\bmac\s?book\s*(air|pro)?\b/i;

/** Busca el modelo dentro de un texto. */
export function findModel(text: string): string | null {
  let m = text.match(RE_PREFIX) ?? text.match(RE_PREFIX_GLUED);
  if (m) return iphone(m[1], m[2], m[3]);
  m = text.match(RE_VARIANT);
  if (m) return iphone(m[1], undefined, m[2]);
  m = text.match(RE_16E);
  if (m) return 'iPhone 16e';
  m = text.match(RE_ARTICLE);
  if (m) return iphone(m[1], undefined, undefined);
  m = text.match(RE_X);
  if (m) return iphone(m[1].slice(0, 2), undefined, m[1].slice(2));
  m = text.match(RE_IPAD);
  if (m) return 'iPad' + (m[1] ? ' ' + m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : '');
  m = text.match(RE_MAC);
  if (m) return 'MacBook' + (m[1] ? ' ' + m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : '');
  // Una línea que es solo el número del modelo ("14", "iPhone" en el mensaje anterior).
  if (/^\s*(1[1-7])\s*$/.test(text)) return iphone(text.trim(), undefined, undefined);
  return null;
}

const SIZES = new Set([16, 32, 64, 128, 256, 512]);

export function findStorage(text: string): number | null {
  let m = text.match(/\b(\d{1,2})\s*(?:tb|teras?)\b/i);
  if (m) return Number(m[1]) * 1024;
  m = text.match(/\b(16|32|64|128|256|512)\s*(?:gb|g|gigas?|mb|gb\.)(?![a-z])/i);
  if (m) return Number(m[1]);
  m = text.match(/\bcapacidad\s*:?\s*(?:de\s*)?(64|128|256|512)\b/i);
  if (m) return Number(m[1]);
  m = text.match(/\bde\s+(64|128|256|512)\b(?!\s*%)/i);
  if (m) return Number(m[1]);
  // Línea suelta con solo la capacidad.
  for (const line of text.split('\n')) {
    const t = line.trim().replace(/[.,!]+$/, '');
    if (/^\d{2,3}$/.test(t) && SIZES.has(Number(t))) return Number(t);
  }
  return null;
}

export function findBattery(text: string): number | null {
  const ok = (n: number) => n >= 50 && n <= 100;
  const pats = [
    /\b(\d{2,3})[ \t]*%/g,
    /(?:bater[ií]a|salud|condici[oó]n|capacidad)[^\d\n]{0,18}?(\d{2,3})\b(?![ \t]*(?:gb|g\b|gigas|mb|tb))/gi,
    /\b(\d{2,3})[ \t]*(?:de[ \t]+)?(?:bater[ií]a|condici[oó]n|salud)/gi,
  ];
  for (const re of pats) for (const m of text.matchAll(re)) if (ok(Number(m[1]))) return Number(m[1]);
  for (const line of text.split('\n')) {
    const t = line.trim().replace(/[.,!]+$/, '');
    if (/^\d{2,3}$/.test(t) && ok(Number(t)) && !SIZES.has(Number(t))) return Number(t);
  }
  return null;
}

/** Precio que pide el cliente, en pesos. Solo con señales claras ($, mil, lucas, "pido", "dame"...). */
export function findPrice(text: string): number | null {
  const toClp = (s: string) => {
    const n = Number(s.replace(/[.\s]/g, ''));
    return n < 5000 ? n * 1000 : n;
  };
  const ok = (n: number) => n >= 30_000 && n <= 3_000_000;
  const pats = [
    /\$\s?(\d{1,3}(?:\.\d{3})+|\d{2,4})(?!\s*%)/,
    /\b(\d{2,4})\s*(?:mil|lucas|luquitas|k)\b/i,
    /\b(?:pido|dame|cerremos en|lo dejo en|te lo dejo en|en)\s+\$?\s?(\d{3}(?:\.\d{3})?)\b(?!\s*(?:gb|g\b|%))/i,
  ];
  for (const re of pats) {
    const m = text.match(re);
    if (m && /(\$|mil|luca|k\b|pido|dame|cerremos|dejo)/i.test(m[0])) {
      const v = toClp(m[1]);
      if (ok(v)) return v;
    }
  }
  return null;
}

/** Mensajes que nombran un modelo pero no lo están vendiendo. */
const NOT_SELLING =
  /\b(tienes|tienen|tendr[aá]s|tendr[aá]n|venden|a la venta|me quiero comprar|quiero comprar|me compr[eé]|compr[eé] el|uso de|cambiar(?:lo)? por|desde que iphone)\b|https?:\/\//i;

const DETAIL_HINT =
  /detalle|raya|rayon|rayón|triz|golpe|piquete|picad|pantalla|cambiad|original|caja|impecable|perfecto estado|excelente|desgaste|sellado|nuevo|face ?id|rota|roto|pixel|boleta|cargador|mica|garant/i;

function clean(s: string) {
  return s.replace(/\s+/g, ' ').trim();
}

/** Detalles: lo que viene después de "Detalles:" y "Piezas cambiadas:", o las líneas que hablan del estado. */
export function findDetails(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const l = clean(line);
    if (!l || l.length < 3) continue;
    const det = l.match(/^(?:%\s*)?detalles?(?:\s+de\s+est[eé]tica)?\s*[:\-.]\s*(.+)$/i) ?? l.match(/^detalles\s+(.+)$/i);
    if (det) {
      out.push(det[1]);
      continue;
    }
    const pz = l.match(/^(?:si\s+tiene\s+)?piezas?\s+cambiadas?\s*[:\-?]\s*(.+)$/i);
    if (pz) {
      out.push('Piezas cambiadas: ' + pz[1]);
      continue;
    }
    if (/^(hola|holaa+|buenas|gracias|ok|oki|dale|ya)\b[!.\s]*$/i.test(l)) continue;
    if (/quiero vender mi (iphone|equipo)|cu[aá]nto pagan|proceso de venta|^modelo\s*:|^capacidad\s*:|^%?\s*salud/i.test(l)) continue;
    if (DETAIL_HINT.test(l)) out.push(l);
  }
  return out;
}

const SESSION_GAP_MS = 7 * 86_400_000;

/**
 * Recorre los mensajes recibidos (en orden) y arma una oferta por equipo.
 * Un mensaje con un modelo distinto abre otro equipo; los mensajes siguientes
 * completan capacidad, batería y detalles del último equipo nombrado.
 */
export function detectOffers(msgs: InMsg[]): Detected[] {
  const sorted = [...msgs].filter((m) => m.text && m.text.trim()).sort((a, b) => a.sent_at.localeCompare(b.sent_at));
  const out: Detected[] = [];
  let cur: (Detected & { details_list: string[]; last: number }) | null = null;
  let pending: { storage: number | null; battery: number | null; details: string[]; texts: string[]; last: number } | null =
    null;

  const flush = () => {
    if (!cur) return;
    const { details_list, last: _last, ...rest } = cur;
    const d = Array.from(new Set(details_list)).join(' · ').slice(0, 400);
    out.push({ ...rest, details: d || null });
    cur = null;
  };

  for (const msg of sorted) {
    const text = msg.text!.trim();
    const t = Date.parse(msg.sent_at);
    if (cur && t - cur.last > SESSION_GAP_MS) {
      flush();
      pending = null;
    }
    if (pending && t - pending.last > SESSION_GAP_MS) pending = null;

    const skip = NOT_SELLING.test(text);
    const model = skip ? null : findModel(text);
    const storage = skip ? null : findStorage(text);
    const battery = skip ? null : findBattery(text);
    const price = skip ? null : findPrice(text);
    const details = skip ? [] : findDetails(text);
    const ref = text.match(/cotizaci[oó]n\s+([A-Z0-9]{4,12})\b/)?.[1] ?? null;

    if (model && (!cur || cur.model !== model)) {
      // Un modelo nuevo: si el actual no tenía modelo "real" se reemplaza, si no se guarda y se abre otro.
      flush();
      cur = {
        key_mid: msg.mid,
        received_at: msg.sent_at.slice(0, 10),
        model,
        storage_gb: null,
        battery: null,
        details: null,
        asking_price: null,
        ref_code: null,
        source_text: '',
        details_list: [],
        last: t,
      };
      // Datos que llegaron antes de nombrar el modelo (por ejemplo "128gb\n80%" y después "es un 14").
      if (pending) {
        cur.storage_gb = pending.storage;
        cur.battery = pending.battery;
        cur.details_list.push(...pending.details);
        cur.source_text = pending.texts.join('\n');
        pending = null;
      }
    }

    if (cur) {
      if (storage && !cur.storage_gb) cur.storage_gb = storage;
      if (battery && !cur.battery) cur.battery = battery;
      if (price) cur.asking_price = price;
      if (ref && !cur.ref_code) cur.ref_code = ref;
      if (!skip && (model || storage || battery || price || details.length)) {
        cur.details_list.push(...details);
        cur.source_text = (cur.source_text ? cur.source_text + '\n' : '') + text;
        cur.last = t;
      }
    } else if (!skip && (storage || battery || details.length)) {
      pending ??= { storage: null, battery: null, details: [], texts: [], last: t };
      if (storage && !pending.storage) pending.storage = storage;
      if (battery && !pending.battery) pending.battery = battery;
      pending.details.push(...details);
      pending.texts.push(text);
      pending.last = t;
    }
  }
  flush();
  for (const o of out) o.source_text = o.source_text.slice(0, 600);
  return out;
}

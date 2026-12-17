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
  has_box: boolean | null; // dijo si tiene (true) o no (false) la caja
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
  if (e && (k === 16 || k === 17)) return `iPhone ${k}e`;
  return `iPhone ${k}${variant(v)}`;
}

const VAR = '(pro\\s*max|promax|pro|plus|mini|max)';
const RE_PREFIX = new RegExp(`\\bi\\s?-?phone\\s*(1[0-7]|[7-9]|xr|xs|x|se)\\b(?:\\s*(e)\\b)?\\s*${VAR}?\\b`, 'i');
const RE_PREFIX_GLUED = new RegExp(`\\bi\\s?-?phone\\s*(1[0-7])(e)?${VAR}?\\b`, 'i');
const RE_VARIANT = new RegExp(`\\b(1[1-7])\\s*${VAR}\\b`, 'i');
const RE_16E = /\b(1[67])(e)\b/i;
const RE_AIR = /\bi\s?-?phone\s*(?:17\s*)?air\b/i;
const RE_ARTICLE = /\b(?:el|un|mi|modelo:?)\s+(1[1-7])\b(?!\s*(?:%|gb|g\b|gigas|mb|tb|de\s+bater))/i;
const RE_X = /\b(xr|xs\s*max|xs)\b/i;
const RE_IPAD = /\bipad\s*(air|pro|mini)?\b/i;
const RE_MAC = /\bmac\s?book\s*(air|pro)?\b/i;

/** Busca el modelo dentro de un texto. */
export function findModel(text: string): string | null {
  if (RE_AIR.test(text)) return 'iPhone Air';
  let m = text.match(RE_PREFIX) ?? text.match(RE_PREFIX_GLUED);
  if (m) return iphone(m[1], m[2], m[3]);
  m = text.match(RE_VARIANT);
  if (m) return iphone(m[1], undefined, m[2]);
  m = text.match(RE_16E);
  if (m) return `iPhone ${m[1]}e`;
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

/** Si el cliente dice que tiene la caja (true), que no (false) o no lo menciona (null). */
export function findBox(text: string): boolean | null {
  if (/\b(sin|no\s+(?:tiene|tengo|trae|viene\s+con|incluye|cuento\s+con)(?:\s+(?:la|su))?)\s+caja\b|\bno\s+tengo\s+(?:la\s+)?caja|\bcaja\s*[:\-]?\s*no\b|\bperd[ií]\s+la\s+caja/i.test(text)) return false;
  if (/\b(con|tiene|tengo|trae|incluye|viene\s+con|y)\s+(?:su\s+|la\s+)?caja\b|\bcaja\s+original\b|\bcaja\s*[:\-]?\s*s[ií]\b/i.test(text)) return true;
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
  let pending: { storage: number | null; battery: number | null; box: boolean | null; details: string[]; texts: string[]; last: number } | null =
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
    const box = skip ? null : findBox(text);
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
        has_box: null,
        ref_code: null,
        source_text: '',
        details_list: [],
        last: t,
      };
      // Datos que llegaron antes de nombrar el modelo (por ejemplo "128gb\n80%" y después "es un 14").
      if (pending) {
        cur.storage_gb = pending.storage;
        cur.battery = pending.battery;
        cur.has_box = pending.box;
        cur.details_list.push(...pending.details);
        cur.source_text = pending.texts.join('\n');
        pending = null;
      }
    }

    if (cur) {
      if (storage && !cur.storage_gb) cur.storage_gb = storage;
      if (battery && !cur.battery) cur.battery = battery;
      if (price) cur.asking_price = price;
      if (box != null && cur.has_box == null) cur.has_box = box;
      if (ref && !cur.ref_code) cur.ref_code = ref;
      if (!skip && (model || storage || battery || price || details.length || box != null)) {
        cur.details_list.push(...details);
        cur.source_text = (cur.source_text ? cur.source_text + '\n' : '') + text;
        cur.last = t;
      }
    } else if (!skip && (storage || battery || details.length || box != null)) {
      pending ??= { storage: null, battery: null, box: null, details: [], texts: [], last: t };
      if (box != null && pending.box == null) pending.box = box;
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

// ---------------------------------------------------------------------------
// Seguimiento del trato: precio que ofreció Dropped, si el cliente aceptó y si ya se compró.

export interface ChatMsg {
  mid: string;
  direction: 'in' | 'out';
  text: string | null;
  sent_at: string;
}

export interface Deal {
  our_price: number | null;
  price_at: string | null;
  accepted_at: string | null;
  accept_text: string | null;
  bought_at: string | null; // el cliente mandó sus datos bancarios o Bruno avisó la transferencia
  comuna: string | null;
  pickup_note: string | null; // lo último que dijo el cliente sobre dónde o cuándo
}

/** Precio que ofrece Dropped en un mensaje suyo ("podemos pagar 250.000", "en 315.000 podríamos recibirlo"). */
export function findOurPrice(text: string): number | null {
  if (!/(pagar|pagamos|recibir|ofrecer|ofrecemos|ofrezco|valor|podemos|podr[ií]amos|damos|te doy)/i.test(text)) return null;
  const m = text.match(/\b(\d{2,3}(?:\.\d{3})+|\d{2,3}\s*(?:mil|lucas|k)\b)/i);
  if (!m) return null;
  const raw = m[1].toLowerCase();
  const n = /mil|luca|k/.test(raw) ? Number(raw.replace(/\D/g, '')) * 1000 : Number(raw.replace(/\./g, ''));
  return n >= 20_000 && n <= 3_000_000 ? n : null;
}

const REJECT =
  /(no,?\s*(muchas\s*)?gracias|muy bajo|es bajo|poco|lo vend[ií]|ya lo vend|seguir[eé] cotizando|me (est[aá]n\s+)?ofrec|me han ofrecido|no me (sirve|acomoda|conviene)|lo (voy a )?pensar|lo pienso|otro lado|gracias por la oferta|déjame pensarlo|dejame pensarlo|no por ahora|esperaba m[aá]s)/i;
const ACCEPT_WORDS = /^(perfect[oa]+|dale+|ok+|okey|oka+|listo+|trato|hecho|de acuerdo|vamos|bac+[aá]+n+|s[ií]+|sip|va|ya+|buena+|me sirve|me tinca|acepto)\b/i;
const ACCEPT_ANY =
  /(me tinca|me sirve|acepto|trato hecho|cerramos|te (lo|los|la) vendo|d[oó]nde (est[aá]n|quedan|se ubican|los encuentro)|cu[aá]l es la direcci[oó]n|me (das|mandas|pasas) la direcci[oó]n|a qu[eé] hora|cu[aá]ndo (puedo|paso|voy|vienes|lo buscan)|ir[ií]a|lo llevo|te lo llevo|paso a dejarlo|voy para all[aá]|pueden venir|pueden ir a buscarlo|me lo vienen a buscar)/i;
const BANK = /\b(rut|cuenta\s*(corriente|vista|rut)|banco|tenpo|mach|mercado\s*pago)\b[\s\S]*\d{5,}/i;
const OUR_PAID = /(transfer[ií]|transferido|te (acabo de )?transfer|ah[ií] va la transferencia|listo el pago|pago (hecho|realizado))/i;

const COMUNAS = [
  'Las Condes', 'Vitacura', 'Lo Barnechea', 'La Reina', 'Providencia', 'Ñuñoa', 'Peñalolén', 'La Florida', 'Macul',
  'Santiago Centro', 'Santiago', 'Independencia', 'Recoleta', 'Huechuraba', 'Conchalí', 'Quilicura', 'Renca',
  'Quinta Normal', 'Estación Central', 'Lo Prado', 'Pudahuel', 'Cerro Navia', 'Maipú', 'Cerrillos', 'San Miguel',
  'San Joaquín', 'La Cisterna', 'El Bosque', 'San Bernardo', 'La Granja', 'La Pintana', 'San Ramón', 'Lo Espejo',
  'Pedro Aguirre Cerda', 'Puente Alto', 'Pirque', 'Colina', 'Chicureo', 'Lampa', 'Buin', 'Talagante', 'Padre Hurtado',
  'Peñaflor', 'Calera de Tango', 'Santa María',
];
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const COMUNA_RE = COMUNAS.map((c) => [new RegExp(`\\b${fold(c)}\\b`), c] as const);

export function findComuna(text: string): string | null {
  const t = fold(text);
  for (const [re, c] of COMUNA_RE) if (re.test(t)) return c;
  return null;
}

/**
 * Lee la conversación desde que el cliente nombró el equipo y sigue el trato:
 * el último precio que ofreció Dropped, si el cliente aceptó (y no se arrepintió) y si ya se pagó.
 */
/** Monto que pide el cliente cuando Bruno le pregunta "¿cuánto te acomoda?" ("pucha ideal 500?", "unos 200 mil"). */
export function findCounter(text: string): number | null {
  if (text.length > 60 || /%|gb\b|gigas|bater/i.test(text)) return null;
  const m = text.match(/\b(\d{1,3}(?:\.\d{3})+|\d{2,4})\s*(mil|lucas|luquitas|k)?\b/i);
  if (!m) return null;
  if (!m[2] && /^(64|128|256|512)$/.test(m[1])) return null;
  let n = Number(m[1].replace(/\./g, ''));
  if (n < 5000) n *= 1000;
  return n >= 20_000 && n <= 3_000_000 ? n : null;
}

/** Bruno acepta el monto que pidió el cliente ("me tinca", "dale", "trato"). */
const WE_ACCEPT = /^(me tinca|dale+|listo+|trato( hecho)?|perfecto+|ok+|okey|de acuerdo|hag[aá]moslo|cerramos|va+mos|bac+[aá]+n+)\b/i;

export function analyzeDeal(msgs: ChatMsg[]): Deal {
  const deal: Deal = { our_price: null, price_at: null, accepted_at: null, accept_text: null, bought_at: null, comuna: null, pickup_note: null };
  const sorted = [...msgs].filter((m) => m.text && m.text.trim()).sort((a, b) => a.sent_at.localeCompare(b.sent_at));
  let counter: number | null = null; // último monto que pidió el cliente
  let asked = false; // Bruno le preguntó cuánto quiere
  for (const m of sorted) {
    const text = m.text!.trim();
    if (m.direction === 'out') {
      // Bruno acepta la contraoferta del cliente: ese monto pasa a ser el precio acordado.
      if (counter && !deal.accepted_at && WE_ACCEPT.test(text) && !findOurPrice(text)) {
        deal.our_price = counter;
        deal.price_at = m.sent_at;
        deal.accepted_at = m.sent_at;
        deal.accept_text = `Aceptaste ${counter.toLocaleString('es-CL')}: ${text}`.slice(0, 200);
        counter = null;
        continue;
      }
      const p = findOurPrice(text);
      if (p) {
        // Un precio nuevo reinicia el trato (si ya habían aceptado otro valor, vale el último).
        if (p !== deal.our_price) {
          deal.our_price = p;
          deal.price_at = m.sent_at;
          if (!deal.bought_at) {
            deal.accepted_at = null;
            deal.accept_text = null;
          }
        }
      }
      if (/cu[aá]nto|acomoda|dispuest[oa]|esperas|pides|pretendes/i.test(text)) asked = true;
      if (deal.accepted_at && OUR_PAID.test(text)) deal.bought_at ??= m.sent_at;
      continue;
    }
    // Mensajes del cliente.
    const comuna = findComuna(text);
    if (comuna) deal.comuna = comuna;
    if (!deal.accepted_at && asked) counter = findCounter(text) ?? counter;
    if (!deal.our_price) continue;
    if (REJECT.test(text)) {
      if (!deal.bought_at) {
        deal.accepted_at = null;
        deal.accept_text = null;
      }
      continue;
    }
    if (!deal.accepted_at && (ACCEPT_ANY.test(text) || ACCEPT_WORDS.test(text)) && !/\?\s*$/.test(text.replace(/d[oó]nde.*\?/i, ''))) {
      deal.accepted_at = m.sent_at;
      deal.accept_text = text.slice(0, 200);
      if (comuna || text.length > 25) deal.pickup_note = text.slice(0, 200);
      continue;
    }
    if (deal.accepted_at) {
      if (BANK.test(text)) deal.bought_at ??= m.sent_at;
      else if (text.length > 3) deal.pickup_note = text.slice(0, 200);
    }
  }
  return deal;
}

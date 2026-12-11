import { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Download, Film, Images, Pin, Plus, Trash2, Upload, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { clp } from './format';

export type AdKind = 'reel' | 'carrusel' | 'post' | 'historia';
export type AdStatus = 'borrador' | 'listo' | 'publicado' | 'pagado' | 'pausado' | 'archivado';

export interface AdMedia {
  src: string; // "/anuncios/x.mp4" (archivo del sitio) o "storage:<ruta>" (bucket privado "ads")
  type: 'video' | 'image';
  name: string;
}

export interface Ad {
  id: string;
  created_at: string;
  updated_at: string;
  title: string;
  kind: AdKind;
  status: AdStatus;
  platform: string;
  caption: string | null;
  media: AdMedia[];
  cover: string | null;
  pinned: boolean;
  sort_order: number;
  published_at: string | null;
  post_url: string | null;
  budget: number | null;
  spend: number | null;
  reach: number | null;
  clicks: number | null;
  messages: number | null;
  notes: string | null;
}

const KINDS: { id: AdKind; label: string }[] = [
  { id: 'reel', label: 'Reel' },
  { id: 'carrusel', label: 'Carrusel' },
  { id: 'post', label: 'Post' },
  { id: 'historia', label: 'Historia' },
];

const STATUSES: { id: AdStatus; label: string; cls: string }[] = [
  { id: 'borrador', label: 'Borrador', cls: 'bg-gray-100 text-gray-600' },
  { id: 'listo', label: 'Listo para usar', cls: 'bg-blue-50 text-blue-700' },
  { id: 'publicado', label: 'Publicado', cls: 'bg-green-50 text-green-700' },
  { id: 'pagado', label: 'Con publicidad pagada', cls: 'bg-[#00D563] text-white' },
  { id: 'pausado', label: 'Pausado', cls: 'bg-amber-50 text-amber-700' },
  { id: 'archivado', label: 'Archivado', cls: 'bg-gray-200 text-gray-500' },
];
const statusOf = (s: AdStatus) => STATUSES.find((x) => x.id === s) ?? STATUSES[0];

const blankAd = (): Omit<Ad, 'id' | 'created_at' | 'updated_at'> => ({
  title: '',
  kind: 'reel',
  status: 'borrador',
  platform: 'Instagram',
  caption: '',
  media: [],
  cover: null,
  pinned: false,
  sort_order: 100,
  published_at: null,
  post_url: null,
  budget: null,
  spend: null,
  reach: null,
  clicks: null,
  messages: null,
  notes: '',
});

const isStorage = (src: string) => src.startsWith('storage:');
const storagePath = (src: string) => src.slice('storage:'.length);

// Convierte rutas "storage:" en enlaces firmados (1 hora); los archivos del sitio se usan tal cual.
function useResolved(srcs: string[]) {
  const [map, setMap] = useState<Record<string, string>>({});
  const key = srcs.join('|');
  useEffect(() => {
    const paths = [...new Set(srcs.filter(isStorage).map(storagePath))];
    if (!paths.length) return;
    let alive = true;
    supabase.storage
      .from('ads')
      .createSignedUrls(paths, 3600)
      .then(({ data }) => {
        if (!alive || !data) return;
        const m: Record<string, string> = {};
        data.forEach((d) => d.path && d.signedUrl && (m['storage:' + d.path] = d.signedUrl));
        setMap((old) => ({ ...old, ...m }));
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (src: string | null | undefined) => (!src ? '' : isStorage(src) ? map[src] ?? '' : src);
}

const coverOf = (ad: Pick<Ad, 'cover' | 'media'>) =>
  ad.cover || ad.media.find((m) => m.type === 'image')?.src || ad.media[0]?.src || null;

export default function AdsTab({ onCountChange }: { onCountChange?: (n: number) => void }) {
  const [ads, setAds] = useState<Ad[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<'' | AdKind>('');
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Ad | 'new' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('ads')
      .select('*')
      .order('pinned', { ascending: false })
      .order('sort_order')
      .order('created_at', { ascending: false });
    setLoading(false);
    if (error) {
      setError(error.message.includes('ads') ? 'Falta crear la tabla de anuncios en Supabase.' : error.message);
      return;
    }
    setError('');
    const rows = (data ?? []) as Ad[];
    setAds(rows);
    onCountChange?.(rows.filter((a) => a.status !== 'archivado').length);
  }, [onCountChange]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = ads.filter(
    (a) => (!kind || a.kind === kind) && (showArchived ? a.status === 'archivado' : a.status !== 'archivado'),
  );
  const resolve = useResolved(useMemo(() => ads.map((a) => coverOf(a) ?? ''), [ads]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => setEditing('new')}
          className="inline-flex items-center gap-2 rounded-full bg-[#00D563] text-white px-4 py-2 font-medium"
        >
          <Plus className="h-4 w-4" /> Nuevo anuncio
        </button>
        <select value={kind} onChange={(e) => setKind(e.target.value as AdKind | '')} className="rounded-xl border px-3 py-2 bg-white">
          <option value="">Todos los formatos</option>
          {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
        <label className="inline-flex items-center gap-2 text-sm text-gray-600">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Ver archivados
        </label>
        <span className="text-sm text-gray-500">{loading ? 'Cargando…' : `${rows.length} anuncios`}</span>
      </div>

      {error && <div className="rounded-xl bg-red-50 text-red-700 p-4">{error}</div>}

      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((a) => {
          const st = statusOf(a.status);
          const c = coverOf(a);
          const url = resolve(c);
          const video = c && a.media.find((m) => m.src === c)?.type === 'video';
          return (
            <button key={a.id} onClick={() => setEditing(a)} className="text-left bg-white rounded-2xl shadow-sm overflow-hidden hover:shadow-md transition">
              <div className={`relative bg-gray-100 ${a.kind === 'reel' || a.kind === 'historia' ? 'aspect-[9/16]' : 'aspect-[4/5]'}`}>
                {url && (video ? (
                  <video src={url} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <img src={url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                ))}
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/60 text-white text-xs px-2 py-1">
                  {a.kind === 'reel' || a.kind === 'historia' ? <Film className="h-3 w-3" /> : <Images className="h-3 w-3" />}
                  {KINDS.find((k) => k.id === a.kind)?.label}
                  {a.media.length > 1 && ` · ${a.media.length}`}
                </span>
                {a.pinned && <Pin className="absolute top-2 right-2 h-5 w-5 text-[#00D563] fill-[#00D563]" />}
              </div>
              <div className="p-3 space-y-2">
                <div className="font-semibold leading-tight">{a.title}</div>
                <span className={`inline-block rounded-full text-xs px-2 py-0.5 ${st.cls}`}>{st.label}</span>
                {(a.spend || a.messages) ? (
                  <div className="text-xs text-gray-500">
                    {a.spend ? `Gastado ${clp(a.spend)}` : ''}
                    {a.messages ? ` · ${a.messages} DMs` : ''}
                  </div>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
      {!loading && !rows.length && !error && (
        <div className="rounded-2xl bg-white p-8 text-center text-gray-500">No hay anuncios aquí todavía.</div>
      )}

      {editing && (
        <AdEditor
          ad={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function num(v: string) {
  const n = Number(v.replace(/[^\d]/g, ''));
  return v.trim() === '' || Number.isNaN(n) ? null : n;
}

function AdEditor({ ad, onClose, onSaved }: { ad: Ad | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(() => (ad ? { ...ad } : { ...blankAd() }));
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((o) => ({ ...o, [k]: v }));
  const resolve = useResolved(f.media.map((m) => m.src));

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setErr('');
    setBusy('Subiendo…');
    const added: AdMedia[] = [];
    for (const file of Array.from(files)) {
      const safe = file.name.normalize('NFD').replace(/[^\w.-]+/g, '-');
      const path = `${new Date().toISOString().slice(0, 10)}/${Date.now()}-${safe}`;
      const { error } = await supabase.storage.from('ads').upload(path, file, { contentType: file.type });
      if (error) {
        setErr(`No se pudo subir ${file.name}: ${error.message}`);
        continue;
      }
      added.push({ src: 'storage:' + path, type: file.type.startsWith('video') ? 'video' : 'image', name: file.name });
    }
    setF((o) => ({ ...o, media: [...o.media, ...added] }));
    setBusy('');
  };

  const removeMedia = (i: number) => {
    const m = f.media[i];
    setF((o) => ({ ...o, media: o.media.filter((_, j) => j !== i), cover: o.cover === m.src ? null : o.cover }));
  };

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= f.media.length) return;
    const media = [...f.media];
    [media[i], media[j]] = [media[j], media[i]];
    set('media', media);
  };

  const save = async () => {
    if (!f.title.trim()) {
      setErr('Ponle un nombre al anuncio.');
      return;
    }
    setBusy('Guardando…');
    const row = {
      title: f.title.trim(),
      kind: f.kind,
      status: f.status,
      platform: f.platform || 'Instagram',
      caption: f.caption || null,
      media: f.media,
      cover: f.cover,
      pinned: f.pinned,
      sort_order: f.sort_order,
      published_at: f.published_at || null,
      post_url: f.post_url || null,
      budget: f.budget,
      spend: f.spend,
      reach: f.reach,
      clicks: f.clicks,
      messages: f.messages,
      notes: f.notes || null,
      updated_at: new Date().toISOString(),
    };
    const { error } = ad ? await supabase.from('ads').update(row).eq('id', ad.id) : await supabase.from('ads').insert(row);
    setBusy('');
    if (error) setErr(error.message);
    else onSaved();
  };

  const remove = async () => {
    if (!ad || !window.confirm(`¿Borrar "${ad.title}"? Si solo dejaste de usarlo, mejor archívalo.`)) return;
    setBusy('Borrando…');
    const paths = ad.media.filter((m) => isStorage(m.src)).map((m) => storagePath(m.src));
    if (paths.length) await supabase.storage.from('ads').remove(paths);
    const { error } = await supabase.from('ads').delete().eq('id', ad.id);
    setBusy('');
    if (error) setErr(error.message);
    else onSaved();
  };

  const copyCaption = async () => {
    await navigator.clipboard.writeText(f.caption ?? '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const costPerDm = f.spend && f.messages ? f.spend / f.messages : null;
  const input = 'w-full rounded-xl border px-3 py-2 bg-white';

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-start sm:items-center justify-center p-2 sm:p-6 overflow-y-auto" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[95vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b px-5 py-3 flex items-center justify-between z-10">
          <h2 className="font-semibold text-lg">{ad ? 'Editar anuncio' : 'Nuevo anuncio'}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800"><X className="h-5 w-5" /></button>
        </div>

        <div className="p-5 grid gap-6 md:grid-cols-2">
          {/* Archivos */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {f.media.map((m, i) => {
                const url = resolve(m.src);
                return (
                  <div key={m.src} className={`relative rounded-xl overflow-hidden bg-gray-100 ${f.cover === m.src ? 'ring-2 ring-[#00D563]' : ''}`}>
                    {m.type === 'video' ? (
                      <video src={url} controls playsInline preload="metadata" className="w-full aspect-[9/16] object-cover bg-black" />
                    ) : (
                      <img src={url} alt={m.name} className="w-full aspect-[4/5] object-cover" />
                    )}
                    <div className="flex items-center justify-between gap-1 p-1 text-xs bg-white">
                      <span className="truncate" title={m.name}>{i + 1}. {m.name}</span>
                      <span className="flex items-center gap-1 shrink-0">
                        <button onClick={() => move(i, -1)} title="Mover antes" className="px-1">‹</button>
                        <button onClick={() => move(i, 1)} title="Mover después" className="px-1">›</button>
                        <button onClick={() => set('cover', m.src)} title="Usar como portada" className={`px-1 ${f.cover === m.src ? 'text-[#00D563]' : ''}`}>★</button>
                        {url && <a href={url} download={m.name} target="_blank" rel="noreferrer" title="Descargar"><Download className="h-3.5 w-3.5" /></a>}
                        <button onClick={() => removeMedia(i)} title="Quitar"><X className="h-3.5 w-3.5 text-red-500" /></button>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <label className={`flex items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 cursor-pointer text-gray-600 hover:border-[#00D563] ${busy ? 'opacity-50' : ''}`}>
              <Upload className="h-4 w-4" /> Subir videos o imágenes
              <input type="file" multiple accept="video/*,image/*" className="hidden" disabled={!!busy} onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
            </label>
            <p className="text-xs text-gray-500">Máximo 50 MB por archivo. ★ marca la portada.</p>
          </div>

          {/* Datos */}
          <div className="space-y-3">
            <input value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="Nombre del anuncio" className={input + ' font-semibold'} />
            <div className="grid grid-cols-2 gap-2">
              <select value={f.kind} onChange={(e) => set('kind', e.target.value as AdKind)} className={input}>
                {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
              </select>
              <select value={f.status} onChange={(e) => set('status', e.target.value as AdStatus)} className={input}>
                {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={f.pinned} onChange={(e) => set('pinned', e.target.checked)} /> Fijar arriba
            </label>

            <div>
              <div className="flex items-center justify-between text-sm text-gray-600 mb-1">
                <span>Texto del post (caption)</span>
                <button onClick={copyCaption} className="inline-flex items-center gap-1 hover:text-[#00D563]">
                  <Copy className="h-3.5 w-3.5" /> {copied ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <textarea value={f.caption ?? ''} onChange={(e) => set('caption', e.target.value)} rows={6} className={input + ' text-sm'} />
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm">
              <label className="space-y-1">
                <span className="text-gray-600">Publicado el</span>
                <input type="date" value={f.published_at ?? ''} onChange={(e) => set('published_at', e.target.value || null)} className={input} />
              </label>
              <label className="space-y-1">
                <span className="text-gray-600">Link del post</span>
                <input value={f.post_url ?? ''} onChange={(e) => set('post_url', e.target.value)} placeholder="instagram.com/p/…" className={input} />
              </label>
            </div>

            <div className="rounded-xl bg-gray-50 p-3 space-y-2">
              <div className="text-sm font-medium">Resultados</div>
              <div className="grid grid-cols-3 gap-2 text-sm">
                {([
                  ['budget', 'Presupuesto $'],
                  ['spend', 'Gastado $'],
                  ['reach', 'Alcance'],
                  ['clicks', 'Clics'],
                  ['messages', 'DMs'],
                ] as const).map(([k, label]) => (
                  <label key={k} className="space-y-1">
                    <span className="text-gray-600 text-xs">{label}</span>
                    <input inputMode="numeric" value={f[k] ?? ''} onChange={(e) => set(k, num(e.target.value))} className={input} />
                  </label>
                ))}
                <div className="space-y-1">
                  <span className="text-gray-600 text-xs">Costo por DM</span>
                  <div className="py-2 font-semibold">{costPerDm ? clp(costPerDm) : '—'}</div>
                </div>
              </div>
            </div>

            <textarea value={f.notes ?? ''} onChange={(e) => set('notes', e.target.value)} rows={2} placeholder="Notas (qué funcionó, a quién apuntar…)" className={input + ' text-sm'} />
          </div>
        </div>

        {err && <div className="mx-5 mb-3 rounded-xl bg-red-50 text-red-700 p-3 text-sm">{err}</div>}

        <div className="sticky bottom-0 bg-white border-t px-5 py-3 flex items-center justify-between">
          {ad ? (
            <button onClick={remove} disabled={!!busy} className="inline-flex items-center gap-1 text-red-600 text-sm">
              <Trash2 className="h-4 w-4" /> Borrar
            </button>
          ) : <span />}
          <div className="flex items-center gap-3">
            {busy && <span className="text-sm text-gray-500">{busy}</span>}
            <button onClick={onClose} className="px-4 py-2 rounded-full border">Cancelar</button>
            <button onClick={save} disabled={!!busy} className="px-5 py-2 rounded-full bg-[#00D563] text-white font-medium disabled:opacity-50">Guardar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

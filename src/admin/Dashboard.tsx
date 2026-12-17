import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3, Bot, Calculator, Boxes, Inbox, LineChart, List, LogOut, Megaphone, MessageCircle, RefreshCw, Search, Store, Tags, Upload,
  type LucideIcon,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { HistoryPoint, Listing, MarketPrice, MonthlyPrice, Offer, Settings, Trade } from './types';
import PricesTab from './PricesTab';
import ListingsTab from './ListingsTab';
import OffersTab from './OffersTab';
import EvolutionTab from './EvolutionTab';
import QuoteTab from './QuoteTab';
import DmsTab from './DmsTab';
import MarketplaceTab from './MarketplaceTab';
import AdsTab from './AdsTab';
import StatsTab from './StatsTab';
import TradesTab, { type TradePrefill } from './TradesTab';
import CalcTab, { type CalcSeed } from './CalcTab';
import AutoTab from './AutoTab';
import { emptyQuote, type QuoteQuery } from './quote';
import { importWorkbook } from './importExcel';

type Tab = 'auto' | 'marketplace' | 'compras' | 'calculadora' | 'anuncios' | 'stats' | 'dms' | 'cotizar' | 'precios' | 'evolucion' | 'avisos' | 'ofertas';

export default function Dashboard({ email }: { email: string }) {
  const [tab, setTab] = useState<Tab>('ofertas');
  const [prices, setPrices] = useState<MarketPrice[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [monthly, setMonthly] = useState<MonthlyPrice[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [importing, setImporting] = useState(false);
  const [quote, setQuote] = useState<QuoteQuery>(emptyQuote);
  const [unread, setUnread] = useState(0);
  const [adsCount, setAdsCount] = useState(0);
  const [offerPrefill, setOfferPrefill] = useState<{ ig_user: string; details: string } | null>(null);
  const [calcSeed, setCalcSeed] = useState<CalcSeed | null>(null);
  const [tradePrefill, setTradePrefill] = useState<TradePrefill | null>(null);
  const openCalc = (s: CalcSeed) => {
    setCalcSeed(s);
    setTab('calculadora');
  };
  const newTradeFromOffer = (p: TradePrefill) => {
    setTradePrefill(p);
    setTab('compras');
  };
  const [chatTarget, setChatTarget] = useState<string | null>(null);
  const openChat = (igsid: string) => {
    setChatTarget(igsid);
    setTab('dms');
  };
  const loadUnread = useCallback(async () => {
    const { data } = await supabase.from('ig_contacts').select('unread').gt('unread', 0);
    setUnread((data ?? []).reduce((n, r) => n + (r as { unread: number }).unread, 0));
  }, []);
  const newOfferFromDm = (p: { ig_user: string; details: string }) => {
    setOfferPrefill(p);
    setTab('ofertas');
  };
  const openQuote = (q: QuoteQuery) => {
    setQuote(q);
    setTab('cotizar');
  };

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    setNotice('');
    setError('');
    try {
      setNotice(await importWorkbook(file));
      await load();
    } catch (err) {
      setError((err as { message?: string })?.message ?? String(err));
    } finally {
      setImporting(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const sb = supabase;
    const [s, p, o] = await Promise.all([
      sb.from('settings').select('*').eq('id', 1).maybeSingle(),
      sb.from('market_prices').select('*').order('model'),
      sb.from('offers').select('*').order('received_at', { ascending: false }).limit(500),
    ]);
    const days = (s.data as Settings | null)?.max_listing_age_days ?? 45;
    const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    const l = await sb
      .from('market_listings')
      .select('*')
      .eq('active', true)
      .gte('captured_at', since)
      .order('model')
      .order('price')
      .limit(2000);
    const [h, tr, mp] = await Promise.all([
      sb.from('market_history').select('*').order('captured_at').limit(5000),
      sb.from('trades').select('*').limit(5000),
      sb.from('monthly_prices').select('*').order('month').limit(5000),
    ]);
    setMonthly(mp.error ? [] : ((mp.data ?? []) as MonthlyPrice[]));
    // Si la migración de evolución aún no se aplicó, el resto del panel sigue funcionando.
    setHistory(h.error ? [] : ((h.data ?? []) as HistoryPoint[]));
    setTrades(tr.error ? [] : ((tr.data ?? []) as Trade[]));
    const err = s.error || p.error || o.error || l.error;
    if (err) setError(err.message);
    if (!s.data && !err) setError('Tu cuenta no tiene acceso al panel.');
    setSettings(s.data as Settings | null);
    setPrices((p.data ?? []) as MarketPrice[]);
    setOffers((o.data ?? []) as Offer[]);
    setListings(((l.data ?? []) as Listing[]).filter((x) => !x.listed_at || x.listed_at >= since));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    loadUnread();
    supabase
      .from('ads')
      .select('id', { count: 'exact', head: true })
      .neq('status', 'archivado')
      .then(({ count }) => setAdsCount(count ?? 0));
  }, [load, loadUnread]);

  const stockCount = trades.filter((t) => t.kind === 'En stock').length;
  const newOffers = offers.filter((o) => o.status === 'nueva').length;
  // Menú agrupado. El número solo aparece donde hay algo pendiente.
  const groups: { title: string; tabs: { id: Tab; label: string; icon: LucideIcon; badge?: number }[] }[] = [
    {
      title: 'Mi negocio',
      tabs: [
        { id: 'compras', label: 'Compras y ventas', icon: Boxes, badge: stockCount },
        { id: 'calculadora', label: 'Calculadora', icon: Calculator },
        { id: 'stats', label: 'Resultados', icon: BarChart3 },
      ],
    },
    {
      title: 'Conseguir equipos',
      tabs: [
        { id: 'dms', label: 'DMs', icon: MessageCircle, badge: unread },
        { id: 'marketplace', label: 'Marketplace', icon: Store },
        { id: 'ofertas', label: 'Ofertas', icon: Inbox, badge: newOffers },
        { id: 'auto', label: 'Respuestas auto', icon: Bot },
        { id: 'cotizar', label: 'Cotizar', icon: Search },
        { id: 'anuncios', label: 'Anuncios', icon: Megaphone },
      ],
    },
    {
      title: 'Mercado',
      tabs: [
        { id: 'precios', label: 'Precios', icon: Tags },
        { id: 'evolucion', label: 'Evolución', icon: LineChart },
        { id: 'avisos', label: 'Avisos', icon: List },
      ],
    },
  ];
  const current = groups.flatMap((g) => g.tabs).find((t) => t.id === tab);
  void adsCount;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo-light.png" alt="Dropped" className="h-10" />
            <span className="hidden sm:inline text-sm font-medium text-gray-400 border-l pl-3">Panel</span>
          </div>
          <div className="flex items-center gap-1 text-sm text-gray-600">
            <span className="hidden md:inline text-gray-400 mr-2">{email}</span>
            <label className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg px-3 py-2 hover:bg-gray-100 ${importing ? 'opacity-50' : ''}`} title="Subir planilla Excel">
              <Upload className="h-4 w-4" />
              <span className="hidden sm:inline">{importing ? 'Importando…' : 'Importar Excel'}</span>
              <input type="file" accept=".xlsx" className="hidden" disabled={importing} onChange={onImport} />
            </label>
            <button onClick={load} className="rounded-lg p-2 hover:bg-gray-100" title="Actualizar">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={() => supabase.auth.signOut()} className="rounded-lg p-2 hover:bg-gray-100" title="Salir">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <nav className="mb-6 bg-white rounded-2xl border p-2 flex flex-wrap gap-1 lg:gap-2">
          {groups.map((g, gi) => (
            <div key={g.title} className={`contents lg:flex lg:flex-col lg:gap-1 ${gi > 0 ? 'lg:border-l lg:pl-2' : ''}`}>
              <div className="hidden lg:block px-3 pt-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400">{g.title}</div>
              <div className="contents lg:flex lg:gap-1">
                {g.tabs.map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={`relative inline-flex items-center gap-1.5 lg:gap-2 rounded-xl px-2.5 lg:px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                        active ? 'bg-[#00D563]/10 text-[#00A84E]' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {t.label}
                      {!!t.badge && (
                        <span className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-semibold inline-flex items-center justify-center ${active ? 'bg-[#00D563] text-white' : 'bg-gray-900 text-white'}`}>
                          {t.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {current && <h1 className="text-2xl font-bold text-gray-900 mb-4">{current.label}</h1>}

        {notice && <div className="mb-4 rounded-xl bg-green-50 text-green-700 p-4">{notice}</div>}
        {error && <div className="mb-4 rounded-xl bg-red-50 text-red-700 p-4">{error}</div>}

        {settings && tab === 'precios' && <PricesTab prices={prices} settings={settings} />}
        {settings && tab === 'evolucion' && <EvolutionTab history={history} trades={trades} monthly={monthly} />}
        {settings && tab === 'avisos' && <ListingsTab listings={listings} days={settings.max_listing_age_days} />}
        {settings && tab === 'cotizar' && <QuoteTab listings={listings} settings={settings} query={quote} onQuery={setQuote} />}
        {settings && tab === 'ofertas' && <OffersTab offers={offers} prices={prices} settings={settings} onChange={load} onQuote={openQuote} prefill={offerPrefill} onPrefillUsed={() => setOfferPrefill(null)} onOpenChat={openChat} onCalc={openCalc} onBought={newTradeFromOffer} />}
        {tab === 'stats' && <StatsTab trades={trades} />}
        {tab === 'compras' && <TradesTab trades={trades} prices={prices} onChange={load} onCalc={openCalc} prefill={tradePrefill} onPrefillUsed={() => setTradePrefill(null)} />}
        {settings && tab === 'calculadora' && <CalcTab prices={prices} trades={trades} settings={settings} seed={calcSeed} onSeedUsed={() => setCalcSeed(null)} />}
        {tab === 'marketplace' && <MarketplaceTab />}
        {tab === 'auto' && <AutoTab onOpenChat={openChat} />}
        {tab === 'anuncios' && <AdsTab onCountChange={setAdsCount} />}
        {tab === 'dms' && <DmsTab onNewOffer={newOfferFromDm} onUnreadChange={loadUnread} onOffersChange={load} onOpenOffers={() => setTab('ofertas')} openIgsid={chatTarget} />}
      </main>
    </div>
  );
}

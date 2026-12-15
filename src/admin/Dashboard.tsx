import { useCallback, useEffect, useState } from 'react';
import { LogOut, RefreshCw, Upload } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { HistoryPoint, Listing, MarketPrice, MonthlyPrice, Offer, Settings, Trade } from './types';
import PricesTab from './PricesTab';
import ListingsTab from './ListingsTab';
import OffersTab from './OffersTab';
import EvolutionTab from './EvolutionTab';
import QuoteTab from './QuoteTab';
import DmsTab from './DmsTab';
import AdsTab from './AdsTab';
import StatsTab from './StatsTab';
import TradesTab, { type TradePrefill } from './TradesTab';
import CalcTab, { type CalcSeed } from './CalcTab';
import { emptyQuote, type QuoteQuery } from './quote';
import { importWorkbook } from './importExcel';

type Tab = 'compras' | 'calculadora' | 'anuncios' | 'stats' | 'dms' | 'cotizar' | 'precios' | 'evolucion' | 'avisos' | 'ofertas';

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

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'dms', label: 'DMs', count: unread },
    { id: 'ofertas', label: 'Ofertas Instagram', count: offers.filter((o) => o.status === 'nueva').length },
    { id: 'cotizar', label: 'Cotizar', count: listings.length },
    { id: 'precios', label: 'Precios de mercado', count: prices.length },
    { id: 'evolucion', label: 'Evolución', count: new Set(history.map((x) => x.captured_at)).size },
    { id: 'avisos', label: 'Avisos', count: listings.length },
    { id: 'compras', label: 'Compras y ventas', count: trades.filter((t) => t.kind === 'En stock').length },
    { id: 'calculadora', label: 'Calculadora', count: 0 },
    { id: 'stats', label: 'Stats negocio', count: trades.filter((t) => t.kind === 'Venta').length },
    { id: 'anuncios', label: 'Anuncios', count: adsCount },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-[#1f1f1d] text-white">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/logo-header.png" alt="Dropped" className="h-10" />
            <span className="font-semibold">Panel</span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden sm:inline text-gray-300">{email}</span>
            <label className={`cursor-pointer inline-flex items-center gap-1 hover:text-[#00D563] ${importing ? 'opacity-50' : ''}`} title="Subir planilla Excel">
              <Upload className="h-5 w-5" />
              <span className="hidden sm:inline">{importing ? 'Importando…' : 'Importar Excel'}</span>
              <input type="file" accept=".xlsx" className="hidden" disabled={importing} onChange={onImport} />
            </label>
            <button onClick={load} className="hover:text-[#00D563]" title="Actualizar">
              <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={() => supabase.auth.signOut()} className="hover:text-[#00D563]" title="Salir">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex gap-2 mb-6 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-full font-medium whitespace-nowrap ${
                tab === t.id ? 'bg-[#00D563] text-white' : 'bg-white text-gray-700 border'
              }`}
            >
              {t.label}{t.id !== 'calculadora' && <span className="opacity-70"> ({t.count})</span>}
            </button>
          ))}
        </div>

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
        {tab === 'anuncios' && <AdsTab onCountChange={setAdsCount} />}
        {tab === 'dms' && <DmsTab onNewOffer={newOfferFromDm} onUnreadChange={loadUnread} onOffersChange={load} onOpenOffers={() => setTab('ofertas')} openIgsid={chatTarget} />}
      </main>
    </div>
  );
}

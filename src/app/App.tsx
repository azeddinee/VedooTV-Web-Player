import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Clapperboard, Film, PlugZap, Tv } from 'lucide-react';
import { I18nProvider } from '../i18n/I18nProvider';
import { useI18n } from '../i18n/useI18n';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ConnectionBar } from '../components/connection/ConnectionBar';
import { NavigationTabs, type CatalogTab } from '../components/navigation/NavigationTabs';
import { useConnectionStore } from '../stores/connection-store';
import { AppFooter } from '../components/navigation/AppFooter';
import { ScrollToTopButton } from '../components/navigation/ScrollToTopButton';
import { LibraryPage } from '../features/library/LibraryPage';
import type { LibrarySection } from '../components/navigation/NavigationTabs';
import { useLibraryStore } from '../stores/library-store';

const TvPage = lazy(() => import('../features/tv/TvPage').then((m) => ({ default: m.TvPage })));
const MoviesPage = lazy(() => import('../features/movies/MoviesPage').then((m) => ({ default: m.MoviesPage })));
const SeriesPage = lazy(() => import('../features/series/SeriesPage').then((m) => ({ default: m.SeriesPage })));
const PlayerModal = lazy(() => import('../components/player/PlayerModal').then((m) => ({ default: m.PlayerModal })));

function ConnectPrompt() {
  const { t } = useI18n();
  const connectVedooTV = useConnectionStore((state) => state.connectVedooTV);
  const errorCode = useConnectionStore((state) => state.errorCode);
  const errorMessage = useConnectionStore((state) => state.errorMessage);
  const needsSubscription = errorCode === 'ACCOUNT_DISABLED';

  async function handleConnect(): Promise<void> {
    const connected = await connectVedooTV();
    if (!connected && useConnectionStore.getState().errorCode === 'AUTH_FAILED') {
      window.location.assign(
        import.meta.env.VITE_VEDOOTV_LOGIN_URL || 'https://dash.vedootv.com/player-login',
      );
    }
  }

  return (
    <section className="relative isolate min-h-[440px] overflow-hidden rounded-[24px] border border-line bg-surface">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-36 -z-10 h-[480px] w-[480px] rounded-full bg-accent/[0.09] blur-[100px]" />
      <div aria-hidden className="pointer-events-none absolute bottom-0 left-0 -z-10 h-64 w-full bg-gradient-to-t from-black/30 to-transparent" />
      <div className="grid min-h-[440px] items-center gap-10 px-7 py-12 sm:px-12 lg:grid-cols-[1.1fr_0.9fr] lg:px-16">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/[0.08] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
            VedooTV Player
          </span>
          <h1 className="mt-6 text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl">
            {needsSubscription ? 'Your subscription is waiting.' : 'Entertainment.'}
            <span className="block text-accent">{needsSubscription ? 'Unlock VedooTV.' : 'Without limits.'}</span>
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-white/60 sm:text-base">
            {needsSubscription
              ? 'An active VedooTV subscription is required to watch live TV, movies and series. Choose a plan to start streaming.'
              : 'Live TV, movies and series come together in one seamless streaming experience. Pick up where you left off and enjoy your entertainment on your terms.'}
          </p>
          <button
            type="button"
            onClick={() => needsSubscription ? window.location.assign('https://dash.vedootv.com/dashboard/subscription') : void handleConnect()}
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-accent-fg shadow-[0_8px_30px_rgba(97,229,255,0.16)] transition hover:-translate-y-0.5 hover:bg-accent/90"
          >
            <PlugZap className="h-4 w-4" aria-hidden />
            {needsSubscription ? 'View subscription plans' : 'Try again'}
          </button>
          <p className="mt-3 text-[11px] text-white/35">{needsSubscription ? 'Already subscribed? Make sure you are using the correct VedooTV account.' : 'Your VedooTV account will connect automatically when you are signed in.'}</p>
          {errorCode !== null && errorCode !== 'AUTH_FAILED' && (
            <p role="alert" className="mt-3 max-w-md text-xs text-amber-300">{errorMessage ?? t.errors[errorCode] ?? t.errors.UNKNOWN}</p>
          )}
        </div>

        <div className="relative mx-auto hidden w-full max-w-[440px] lg:block">
          <div className="absolute inset-8 rounded-full bg-accent/10 blur-3xl" />
          <div className="relative grid grid-cols-5 gap-3 [transform:perspective(900px)_rotateY(-12deg)_rotateX(3deg)]">
            <div className="col-span-3 space-y-3">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#20242d] p-3 shadow-2xl">
                <div className="flex items-center justify-between text-[10px] font-semibold text-white/60">
                  <span className="flex items-center gap-2"><Tv className="h-3.5 w-3.5 text-accent" /> LIVE TV</span>
                  <span className="rounded bg-red-500/90 px-1.5 py-0.5 text-[8px] text-white">LIVE</span>
                </div>
                <div className="mt-3 aspect-video rounded-lg bg-gradient-to-br from-slate-700 via-slate-900 to-black p-3">
                  <div className="flex h-full items-end"><span className="text-xs font-bold tracking-wide text-white">WATCH LIVE</span></div>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#171b23] p-3 shadow-2xl">
                <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold text-white/65"><Film className="h-3.5 w-3.5 text-accent" /> MOVIES</div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="aspect-[2/3] rounded-lg bg-gradient-to-br from-amber-700 to-red-950" />
                  <div className="aspect-[2/3] rounded-lg bg-gradient-to-br from-blue-600 to-slate-950" />
                  <div className="aspect-[2/3] rounded-lg bg-gradient-to-br from-violet-700 to-black" />
                </div>
              </div>
            </div>
            <div className="col-span-2 mt-10 space-y-3">
              <div className="rounded-2xl border border-accent/25 bg-[#17252b] p-3 shadow-2xl">
                <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold text-white/70"><Clapperboard className="h-3.5 w-3.5 text-accent" /> SERIES</div>
                <div className="aspect-[2/3] rounded-lg bg-gradient-to-br from-emerald-700 via-slate-900 to-black" />
                <div className="mt-2 h-1.5 w-3/4 rounded-full bg-white/15" />
                <div className="mt-1.5 h-1.5 w-1/2 rounded-full bg-white/10" />
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <div className="h-1.5 w-2/3 rounded-full bg-accent/50" />
                <div className="mt-2 h-1.5 w-full rounded-full bg-white/10" />
                <div className="mt-1.5 h-1.5 w-4/5 rounded-full bg-white/10" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Shell() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<CatalogTab>('tv');
  const [librarySection, setLibrarySection] = useState<LibrarySection | null>(null);
  const [isMovieDetail, setIsMovieDetail] = useState(false);
  const [isSeriesDetail, setIsSeriesDetail] = useState(false);
  const subscriber = useConnectionStore((state) => state.subscriber);
  const setLibraryOwner = useLibraryStore((state) => state.setOwner);
  const status = useConnectionStore((state) => state.status);
  const connectionId = useConnectionStore((state) => state.connectionId);
  const connectVedooTV = useConnectionStore((state) => state.connectVedooTV);
  const autoConnectStarted = useRef(false);
  const isConnected = status === 'connected' && connectionId !== null;

  useEffect(() => {
    setLibraryOwner(subscriber?.email?.toLowerCase() || subscriber?.name?.toLowerCase() || 'guest');
  }, [subscriber, setLibraryOwner]);

  useEffect(() => {
    if (autoConnectStarted.current) return;
    autoConnectStarted.current = true;
    void (async () => {
      const connected = await connectVedooTV();
      if (!connected && useConnectionStore.getState().errorCode === 'AUTH_FAILED') {
        window.location.assign(
          import.meta.env.VITE_VEDOOTV_LOGIN_URL || 'https://dash.vedootv.com/player-login',
        );
      }
    })();
  }, [connectVedooTV]);

  return (
    <div className="min-h-dvh">
      <ConnectionBar />
      <main className="mx-auto max-w-[1480px] px-4 py-7 sm:px-6 lg:px-10 lg:py-9">
        <div className="grid gap-6 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-6">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <NavigationTabs active={activeTab} libraryActive={librarySection} onLibraryChange={setLibrarySection} onChange={(tab) => { setLibrarySection(null); setActiveTab(tab); if (tab !== 'movies') setIsMovieDetail(false); if (tab !== 'series') setIsSeriesDetail(false); }} />
          </aside>
          <section className="min-w-0 space-y-6">
            <div className={(activeTab === 'movies' && isMovieDetail) || (activeTab === 'series' && isSeriesDetail) || librarySection !== null ? 'hidden' : 'border-b border-line pb-4'}>
              {!((activeTab === 'movies' && isMovieDetail) || (activeTab === 'series' && isSeriesDetail) || librarySection !== null) && <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">{librarySection ? (librarySection === 'favorites' ? 'My Favorites' : librarySection === 'continue' ? 'Continue Watching' : 'Recently Added') : t.nav[activeTab]}</h1>}
            </div>
            {!isConnected ? (
              <ConnectPrompt />
            ) : (
              <Suspense
                fallback={
                  <div className="flex gap-4 overflow-hidden pb-3">
                    {Array.from({ length: 8 }).map((_, index) => (
                      <div key={index} className="aspect-[2/3] w-[148px] shrink-0 animate-pulse rounded-xl bg-surface sm:w-[168px]" />
                    ))}
                  </div>
                }
              >
                {librarySection !== null && <LibraryPage section={librarySection} connectionId={connectionId} />}
                {librarySection === null && activeTab === 'tv' && <TvPage connectionId={connectionId} />}
                {librarySection === null && activeTab === 'movies' && <MoviesPage connectionId={connectionId} onDetailViewChange={setIsMovieDetail} />}
                {librarySection === null && activeTab === 'series' && <SeriesPage connectionId={connectionId} onDetailViewChange={setIsSeriesDetail} />}
              </Suspense>
            )}
          </section>
        </div>
      </main>
      <AppFooter />
      <Suspense fallback={null}><PlayerModal /></Suspense>
      <ScrollToTopButton />
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <ErrorBoundary><Shell /></ErrorBoundary>
    </I18nProvider>
  );
}




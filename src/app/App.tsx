import { lazy, Suspense, useEffect, useRef, useState } from 'react';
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
  const errorCode = useConnectionStore((state) => state.errorCode);
  const errorMessage = useConnectionStore((state) => state.errorMessage);
  const autoConnectStarted = useRef(false);
  const isConnected = status === 'connected' && connectionId !== null;

  useEffect(() => {
    setLibraryOwner(subscriber?.email?.toLowerCase() || subscriber?.name?.toLowerCase() || 'guest');
  }, [subscriber, setLibraryOwner]);

  useEffect(() => {
    if (autoConnectStarted.current) return;
    autoConnectStarted.current = true;
    void (async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const connected = await connectVedooTV();
        if (connected) return;
        const latestError = useConnectionStore.getState().errorCode;
        if (latestError === 'AUTH_FAILED') {
          window.location.assign(import.meta.env.VITE_VEDOOTV_LOGIN_URL || 'https://dash.vedootv.com/player-login');
          return;
        }
        if (latestError === 'ACCOUNT_DISABLED' || attempt === 2) return;
        await new Promise((resolve) => window.setTimeout(resolve, 1800 * (attempt + 1)));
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
              <div className="flex min-h-[55vh] items-center justify-center rounded-2xl border border-line bg-surface px-6 py-12 text-center">
                <div className="max-w-md">
                  {status === 'connecting' || status === 'disconnected' ? (
                    <>
                      <div className="mx-auto mb-5 h-9 w-9 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                      <h1 className="text-lg font-semibold text-white">Connecting to your channels</h1>
                      <p className="mt-2 text-sm text-white/50">Please wait while VedooTV loads your Live TV, movies and series.</p>
                    </>
                  ) : errorCode === 'ACCOUNT_DISABLED' ? (
                    <>
                      <h1 className="text-lg font-semibold text-white">An active subscription is required</h1>
                      <p role="alert" className="mt-2 text-sm text-white/55">{errorMessage ?? 'Please check your VedooTV subscription.'}</p>
                      <button type="button" onClick={() => window.location.assign('https://dash.vedootv.com/dashboard/subscription')} className="mt-5 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-accent-fg">View subscription</button>
                    </>
                  ) : (
                    <>
                      <h1 className="text-lg font-semibold text-white">We couldn’t connect to VedooTV</h1>
                      <p role="alert" className="mt-2 text-sm text-white/55">{errorMessage ?? t.errors[errorCode ?? 'UNKNOWN'] ?? t.errors.UNKNOWN}</p>
                      <button type="button" onClick={() => void connectVedooTV()} className="mt-5 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-accent-fg">Retry connection</button>
                    </>
                  )}
                </div>
              </div>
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




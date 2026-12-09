import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useCatalogStore } from '../../stores/catalog-store';
import { usePlayerStore } from '../../stores/player-store';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useI18n } from '../../i18n/useI18n';
import { interpolate } from '../../i18n/dictionaries';
import type { CatalogItem, CatalogType, Movie, SeriesSummary } from '../../types/models';
import { normalizeForSearch } from '../../lib/text';
import { CategoryRail } from '../navigation/CategoryRail';
import { MediaCard, type CardVariant } from './MediaCard';
import { EmptyState, ErrorState, GridSkeleton } from './StatusViews';
const PAGE_SIZE = 28;
const MAX_SEARCH_RESULTS = 300;
const MIN_QUERY_LENGTH = 2;
interface CatalogBrowserProps {
  type: CatalogType; variant: CardVariant; connectionId: string;
  onSelectSeries?: (series: SeriesSummary) => void;
  onSelectMovie?: (movie: Movie) => void;
}
interface CardProps { key: string; title: string; imageUrl: string | null; subtitle: string | null; badge: string | null; onClick?: () => void; }
type OpenPlayerFn = (kind: 'channel' | 'movie', id: string, name: string) => void;
function cardPropsFor(item: CatalogItem, onSelectSeries: ((series: SeriesSummary) => void) | undefined, onSelectMovie: ((movie: Movie) => void) | undefined, onOpenPlayer: OpenPlayerFn): CardProps {
  if ('epgId' in item) return { key: `tv-${item.id}`, title: item.name, imageUrl: item.logo, subtitle: item.number === null ? null : `#${item.number}`, badge: null, onClick: () => onOpenPlayer('channel', item.id, item.name) };
  if ('cover' in item) return { key: `series-${item.id}`, title: item.name, imageUrl: item.cover, subtitle: item.genre, badge: item.rating, onClick: onSelectSeries ? () => onSelectSeries(item) : undefined };
  return { key: `movie-${item.id}`, title: item.name, imageUrl: item.logo, subtitle: null, badge: item.rating, onClick: onSelectMovie ? () => onSelectMovie(item) : () => onOpenPlayer('movie', item.id, item.name) };
}
export function CatalogBrowser({ type, variant, connectionId, onSelectSeries, onSelectMovie }: CatalogBrowserProps) {
  const { t } = useI18n();
  const [rawQuery, setRawQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const debouncedQuery = useDebouncedValue(rawQuery.trim(), 250);
  const query = normalizeForSearch(debouncedQuery);
  const isSearchMode = query.length >= MIN_QUERY_LENGTH;
  const openPlayer = usePlayerStore((state) => state.open);
  const categories = useCatalogStore((state) => state.categories[type]);
  const activeId = useCatalogStore((state) => state.activeCategoryId[type]);
  const selectCategory = useCatalogStore((state) => state.selectCategory);
  const ensureStreams = useCatalogStore((state) => state.ensureStreams);
  const ensureAllStreams = useCatalogStore((state) => state.ensureAllStreams);
  const allEntry = useCatalogStore((state) => state.streams[`${type}:all`]);
  const streamsEntry = useCatalogStore((state) => activeId === null ? undefined : state.streams[`${type}:${activeId}`]);
  const activeCategoryName = categories.data?.find((category) => category.id === activeId)?.name ?? (type === 'tv' ? 'Live TV' : t.nav[type]);
  useEffect(() => { if (isSearchMode) void ensureAllStreams(type); }, [isSearchMode, type, ensureAllStreams]);
  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [type, activeId, query]);
  const results = useMemo(() => {
    if (!isSearchMode || allEntry?.status !== 'success' || allEntry.data === null) return [];
    return allEntry.data.filter((item) => normalizeForSearch(item.name).includes(query));
  }, [isSearchMode, allEntry, query]);
  const totalMatches = results.length;
  const visibleResults = useMemo(() => results.slice(0, MAX_SEARCH_RESULTS).slice(0, visibleCount), [results, visibleCount]);
  const categoryItems = streamsEntry?.status === 'success' && streamsEntry.data ? streamsEntry.data : [];
  const visibleItems = useMemo(() => categoryItems.slice(0, visibleCount), [categoryItems, visibleCount]);
  const handleSelectCategory = useCallback((categoryId: string) => { setRawQuery(''); selectCategory(type, categoryId); }, [type, selectCategory]);
  const handleOpenPlayer = useCallback<OpenPlayerFn>((kind, id, name) => openPlayer({ kind, catalogType: type, id, name }), [openPlayer, type]);
  useEffect(() => {
    if (categories.status === 'success' && activeId === null && (categories.data?.length ?? 0) > 0) {
      const first = categories.data?.[0]; if (first) selectCategory(type, first.id);
    }
  }, [categories, activeId, type, selectCategory]);
  useEffect(() => {
    if (type === 'tv') return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setVisibleCount((count) => Math.min(count + PAGE_SIZE, isSearchMode ? Math.min(totalMatches, MAX_SEARCH_RESULTS) : categoryItems.length));
    }, { rootMargin: '100px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [type, isSearchMode, totalMatches, categoryItems.length, visibleCount]);
  const searchPlaceholder = type === 'tv' ? t.catalog.searchChannels : type === 'movies' ? t.catalog.searchMovies : t.catalog.searchSeries;
  const renderCards = (items: CatalogItem[]) => items.map((item) => {
    const { key, ...props } = cardPropsFor(item, onSelectSeries, onSelectMovie, handleOpenPlayer);
    return <MediaCard key={key} variant={variant} {...props} />;
  });
  const isGrid = type !== 'tv';
  return <div className="space-y-6">
    <div className="relative max-w-[520px]">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" aria-hidden />
      <input type="text" enterKeyHint="search" autoComplete="off" value={rawQuery} onChange={(event) => setRawQuery(event.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="w-full rounded-xl border border-line bg-surface py-2.5 pl-9 pr-9 text-[13px] text-white placeholder:text-white/30 outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/15" />
      {rawQuery.length > 0 && <button type="button" aria-label={t.catalog.clearSearch} onClick={() => setRawQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/40 transition hover:bg-hover hover:text-white"><X className="h-4 w-4" /></button>}
    </div>
    <div className="flex flex-col gap-5">
      <CategoryRail type={type} connectionId={connectionId} onSelectCategory={handleSelectCategory} />
      {!isSearchMode && <div className="flex items-center justify-between gap-3"><h2 className="text-base font-semibold tracking-tight text-white">{activeCategoryName}</h2>{streamsEntry?.status === 'success' && streamsEntry.data && <span className="text-[11px] text-white/40">{interpolate(t.catalog.resultsCount, { count: streamsEntry.data.length })}</span>}</div>}
      <section className="min-w-0 flex-1" aria-live="polite">
        {isSearchMode ? <>
          {allEntry?.status === 'loading' && <GridSkeleton variant={variant} />}
          {allEntry?.status === 'error' && <ErrorState onRetry={() => void ensureAllStreams(type)} />}
          {allEntry?.status === 'success' && (totalMatches === 0 ? <div className="flex items-center justify-center rounded-[12px] border border-line bg-surface px-6 py-14 text-center"><p className="text-[13px] text-white/46">{t.catalog.noResults} <span className="font-medium text-white">“{debouncedQuery}”</span></p></div> : <>
            <p className="mb-3 text-[11px] font-medium text-white/46">{interpolate(t.catalog.resultsCount, { count: totalMatches })}{totalMatches > MAX_SEARCH_RESULTS ? ` · ${t.catalog.truncatedNote}` : ''}</p>
            <div className={isGrid ? 'grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:gap-4' : 'scroll-slim flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 sm:gap-4'}>{renderCards(visibleResults)}</div>
          </>)}
        </> : <>
          {streamsEntry?.status === 'loading' && <GridSkeleton variant={variant} />}
          {streamsEntry?.status === 'error' && <ErrorState onRetry={() => activeId !== null && void ensureStreams(type, activeId)} />}
          {streamsEntry?.status === 'success' && streamsEntry.data !== null && (streamsEntry.data.length === 0 ? <EmptyState /> : <div className={isGrid ? 'grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:gap-4' : 'scroll-slim flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 sm:gap-4'}>{renderCards(visibleItems)}</div>)}
          {(streamsEntry === undefined || streamsEntry.status === 'idle') && <GridSkeleton variant={variant} />}
        </>}
        {isGrid && <div ref={sentinelRef} className="h-8" aria-hidden />}
      </section>
    </div>
  </div>;
}

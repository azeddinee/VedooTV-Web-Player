import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useCatalogStore } from '../../stores/catalog-store';
import { usePlayerStore } from '../../stores/player-store';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useI18n } from '../../i18n/useI18n';
import { interpolate } from '../../i18n/dictionaries';
import type { CatalogItem, CatalogType, Movie, SeriesSummary } from '../../types/models';
import { normalizeForSearch } from '../../lib/text';
import { MediaCard, type CardVariant } from './MediaCard';
import { ErrorState, GridSkeleton } from './StatusViews';
import { CategoryRail } from '../navigation/CategoryRail';
import { useLibraryStore } from '../../stores/library-store';

const PAGE_SIZE = 28;
const MAX_SEARCH_RESULTS = 300;
const MIN_QUERY_LENGTH = 2;

interface CatalogBrowserProps {
  type: CatalogType; variant: CardVariant; connectionId: string;
  onSelectSeries?: (series: SeriesSummary) => void;
  onSelectMovie?: (movie: Movie) => void;
}
interface CardProps { key: string; title: string; imageUrl: string | null; subtitle: string | null; badge: string | null; onClick?: () => void; }
type OpenPlayerFn = (kind: 'channel' | 'movie', id: string, name: string, image?: string | null) => void;

function cardPropsFor(item: CatalogItem, onSelectSeries: ((series: SeriesSummary) => void) | undefined, onSelectMovie: ((movie: Movie) => void) | undefined, onOpenPlayer: OpenPlayerFn): CardProps {
  if ('epgId' in item) return { key: `tv-${item.id}`, title: item.name, imageUrl: item.logo, subtitle: null, badge: null, onClick: () => onOpenPlayer('channel', item.id, item.name, item.logo) };
  if ('cover' in item) return { key: `series-${item.id}`, title: item.name, imageUrl: item.cover, subtitle: item.genre, badge: item.rating, onClick: onSelectSeries ? () => onSelectSeries(item) : undefined };
  return { key: `movie-${item.id}`, title: item.name, imageUrl: item.logo, subtitle: null, badge: item.rating, onClick: onSelectMovie ? () => onSelectMovie(item) : () => onOpenPlayer('movie', item.id, item.name, item.logo) };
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
  const toggleFavorite = useLibraryStore((state) => state.toggleFavorite);
  const favorites = useLibraryStore((state) => state.favorites);
  const ensureStreams = useCatalogStore((state) => state.ensureStreams);
  const ensureAllStreams = useCatalogStore((state) => state.ensureAllStreams);
  const activeCategoryId = useCatalogStore((state) => state.activeCategoryId[type]);
  const categoryEntry = useCatalogStore((state) => activeCategoryId ? state.streams[`${type}:${activeCategoryId}`] : undefined);
  const allEntry = useCatalogStore((state) => state.streams[`${type}:all`]);
  const displayedEntry = isSearchMode ? allEntry : categoryEntry;

  useEffect(() => {
    if (activeCategoryId) void ensureStreams(type, activeCategoryId);
  }, [type, connectionId, activeCategoryId, ensureStreams]);
  useEffect(() => {
    if (isSearchMode) void ensureAllStreams(type);
  }, [type, connectionId, isSearchMode, ensureAllStreams]);
  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [type, activeCategoryId, query]);

  const sourceItems = displayedEntry?.status === 'success' && displayedEntry.data ? displayedEntry.data : [];
  const results = useMemo(() => {
    if (!isSearchMode) return sourceItems;
    return sourceItems.filter((item) => normalizeForSearch(item.name).includes(query));
  }, [isSearchMode, sourceItems, query]);
  const totalMatches = results.length;
  const visibleItems = useMemo(
    () => results.slice(0, isSearchMode ? MAX_SEARCH_RESULTS : results.length).slice(0, visibleCount),
    [results, visibleCount, isSearchMode],
  );

  const handleOpenPlayer = useCallback<OpenPlayerFn>((kind, id, name, image) => openPlayer({ kind, catalogType: type, id, name, image }), [openPlayer, type]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisibleCount((count) => Math.min(count + PAGE_SIZE, isSearchMode ? Math.min(totalMatches, MAX_SEARCH_RESULTS) : totalMatches));
      }
    }, { rootMargin: '100px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [isSearchMode, totalMatches, visibleCount, displayedEntry?.status]);

  const searchPlaceholder = type === 'tv' ? t.catalog.searchChannels : type === 'movies' ? t.catalog.searchMovies : t.catalog.searchSeries;
  const renderCards = (items: CatalogItem[]) => items.map((item) => {
    const { key, ...props } = cardPropsFor(item, onSelectSeries, onSelectMovie, handleOpenPlayer);
    const libraryItem = 'epgId' in item ? null : { key: `${type}:${item.id}`, id: item.id, catalogType: type, kind: type === 'series' ? 'episode' as const : 'movie' as const, name: item.name, image: 'cover' in item ? item.cover : item.logo };
    return <MediaCard key={key} variant={variant} {...props} connectionId={'epgId' in item ? connectionId : undefined} channelId={'epgId' in item ? item.id : undefined} isFavorite={libraryItem ? favorites.some((favorite) => favorite.key === libraryItem.key) : false} onToggleFavorite={libraryItem ? () => toggleFavorite(libraryItem) : undefined} />;
  });

  return <div className="space-y-5">
    <div className="relative max-w-[520px]">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" aria-hidden />
      <input type="text" enterKeyHint="search" autoComplete="off" value={rawQuery} onChange={(event) => setRawQuery(event.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="w-full rounded-xl border border-line bg-surface py-2.5 pl-9 pr-9 text-[13px] text-white placeholder:text-white/30 outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/15" />
      {rawQuery.length > 0 && <button type="button" aria-label={t.catalog.clearSearch} onClick={() => setRawQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/40 transition hover:bg-hover hover:text-white"><X className="h-4 w-4" /></button>}
    </div>
    <CategoryRail type={type} connectionId={connectionId} />
    <section className="min-w-0 flex-1" aria-live="polite">
      {(displayedEntry === undefined || displayedEntry.status === 'idle' || displayedEntry.status === 'loading') && <GridSkeleton variant={variant} />}
      {displayedEntry?.status === 'error' && <ErrorState onRetry={() => isSearchMode ? void ensureAllStreams(type) : activeCategoryId && void ensureStreams(type, activeCategoryId)} />}
      {displayedEntry?.status === 'success' && (totalMatches === 0
        ? <div className="flex items-center justify-center rounded-[12px] border border-line bg-surface px-6 py-14 text-center"><p className="text-[13px] text-white/46">{isSearchMode ? <>{t.catalog.noResults} <span className="font-medium text-white">“{debouncedQuery}”</span></> : 'No content in this category yet.'}</p></div>
        : <>
          {isSearchMode && <p className="mb-3 text-[11px] font-medium text-white/46">{interpolate(t.catalog.resultsCount, { count: totalMatches })}{totalMatches > MAX_SEARCH_RESULTS ? ` · ${t.catalog.truncatedNote}` : ''}</p>}
          <div className={type === 'tv' ? 'flex flex-col gap-2' : 'grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:gap-4'}>{renderCards(visibleItems)}</div>
        </>)}
      <div ref={sentinelRef} className="h-8" aria-hidden />
    </section>
  </div>;
}

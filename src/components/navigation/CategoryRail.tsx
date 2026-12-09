import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import { useCatalogStore } from '../../stores/catalog-store';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import type { CatalogType } from '../../types/models';
import { ErrorState, RailSkeleton } from '../media/StatusViews';

interface CategoryRailProps {
  type: CatalogType;
  connectionId: string;
  onSelectCategory?: (categoryId: string) => void;
}

export function CategoryRail({ type, connectionId, onSelectCategory }: CategoryRailProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query.trim().toLowerCase(), 200);
  const entry = useCatalogStore((state) => state.categories[type]);
  const activeId = useCatalogStore((state) => state.activeCategoryId[type]);
  const selectCategory = useCatalogStore((state) => state.selectCategory);
  const ensureCategories = useCatalogStore((state) => state.ensureCategories);

  useEffect(() => {
    void ensureCategories(type);
  }, [type, connectionId, ensureCategories]);

  const categories = useMemo(() => {
    if (entry.data === null) return [];
    if (debouncedQuery.length === 0) return entry.data;
    return entry.data.filter((category) => category.name.toLowerCase().includes(debouncedQuery));
  }, [entry.data, debouncedQuery]);

  return (
    <aside className="w-full shrink-0">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t.catalog.searchCategories}
          className="w-full rounded-xl border border-line bg-surface px-3 py-2 pl-9 text-[13px] text-white placeholder:text-white/30 outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/15"
        />
      </div>
      <nav aria-label={t.nav[type]} className="scroll-slim mt-3 flex max-w-full gap-2 overflow-x-auto pb-2">
        {entry.status === 'loading' && <RailSkeleton />}
        {entry.status === 'error' && <ErrorState compact onRetry={() => void ensureCategories(type)} />}
        {entry.status === 'success' && categories.map((category) => {
          const isActive = category.id === activeId;
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onSelectCategory ? onSelectCategory(category.id) : selectCategory(type, category.id)}
              aria-current={isActive ? 'true' : undefined}
              title={category.name || undefined}
              className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-4 py-2 text-left text-[12px] transition ${isActive ? 'border-accent/25 bg-accent/[0.10] font-semibold text-accent' : 'border-line bg-surface text-white/60 hover:border-white/20 hover:text-white'}`}
            >
              {category.name || t.catalog.untitled}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

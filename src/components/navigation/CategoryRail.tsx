import { useEffect } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { useCatalogStore } from '../../stores/catalog-store';
import type { CatalogType } from '../../types/models';
import { ErrorState, RailSkeleton } from '../media/StatusViews';

interface CategoryRailProps { type: CatalogType; connectionId: string; }

export function CategoryRail({ type, connectionId }: CategoryRailProps) {
  const { t } = useI18n();
  const entry = useCatalogStore((state) => state.categories[type]);
  const activeId = useCatalogStore((state) => state.activeCategoryId[type]);
  const selectCategory = useCatalogStore((state) => state.selectCategory);
  const ensureCategories = useCatalogStore((state) => state.ensureCategories);

  useEffect(() => { void ensureCategories(type); }, [type, connectionId, ensureCategories]);
  const firstCategoryId = entry.data?.[0]?.id;
  useEffect(() => {
    if (entry.status === 'success' && firstCategoryId && !activeId) {
      selectCategory(type, firstCategoryId);
    }
  }, [entry.status, firstCategoryId, activeId, selectCategory, type]);

  return (
    <aside className="w-full shrink-0">
      <nav aria-label={t.nav[type]} className="scroll-slim flex max-w-full gap-2 overflow-x-auto pb-2">
        {entry.status === 'loading' && <RailSkeleton />}
        {entry.status === 'error' && <ErrorState compact onRetry={() => void ensureCategories(type)} />}
        {entry.status === 'success' && entry.data?.map((category) => {
          const isActive = category.id === activeId;
          return <button key={category.id} type="button" onClick={() => selectCategory(type, category.id)}
            aria-current={isActive ? 'true' : undefined} title={category.name || undefined}
            className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-4 py-2 text-left text-[12px] transition ${isActive ? 'border-accent/25 bg-accent/[0.10] font-semibold text-accent' : 'border-line bg-surface text-white/60 hover:border-white/20 hover:text-white'}`}>
            {category.name || t.catalog.untitled}
          </button>;
        })}
      </nav>
    </aside>
  );
}

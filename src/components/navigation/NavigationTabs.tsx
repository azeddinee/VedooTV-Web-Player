import { Clapperboard, Film, Tv, type LucideIcon } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';

export type CatalogTab = 'tv' | 'movies' | 'series';

interface TabDefinition {
  id: CatalogTab;
  icon: LucideIcon;
}

const TABS: readonly TabDefinition[] = [
  { id: 'tv', icon: Tv },
  { id: 'movies', icon: Film },
  { id: 'series', icon: Clapperboard },
];

interface NavigationTabsProps {
  active: CatalogTab;
  onChange: (tab: CatalogTab) => void;
}

export function NavigationTabs({ active, onChange }: NavigationTabsProps) {
  const { t } = useI18n();

  return (
    <nav aria-label="Catalog" className="flex gap-1.5 lg:flex-col lg:gap-2">
      {TABS.map(({ id, icon: Icon }) => {
        const isActive = id === active;
        return (
          <button
            key={id}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onChange(id)}
            className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl px-4 text-[13px] font-medium transition lg:h-auto lg:min-h-[76px] lg:flex-col lg:justify-center lg:gap-2 lg:px-2 lg:py-3 ${
              isActive
                ? 'border border-accent/20 bg-accent/[0.10] text-accent shadow-[0_4px_18px_rgba(97,229,255,0.10)]'
                : 'border border-transparent text-white/60 hover:bg-hover hover:text-white'
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden />
            {t.nav[id]}
          </button>
        );
      })}
    </nav>
  );
}

import { useState } from 'react';
import { Clapperboard, Film, Tv, Heart, PlayCircle, Sparkles, CircleUserRound, ChevronUp, ExternalLink, HelpCircle, LogOut, type LucideIcon } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import { useConnectionStore } from '../../stores/connection-store';
export type CatalogTab = 'tv' | 'movies' | 'series';
interface TabDefinition { id: CatalogTab; icon: LucideIcon; }
const TABS: readonly TabDefinition[] = [
  { id: 'tv', icon: Tv }, { id: 'movies', icon: Film }, { id: 'series', icon: Clapperboard },
];
interface NavigationTabsProps { active: CatalogTab; onChange: (tab: CatalogTab) => void; }
const DASH = 'https://dash.vedootv.com';
export function NavigationTabs({ active, onChange }: NavigationTabsProps) {
  const { t } = useI18n();
  const subscriber = useConnectionStore((state) => state.subscriber);
  const disconnect = useConnectionStore((state) => state.disconnect);
  const [menuOpen, setMenuOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(true);
  const subscriberName = subscriber?.name?.trim() || subscriber?.email?.trim() || 'Subscriber';
  async function handleSignOut(): Promise<void> {
    setMenuOpen(false);
    try { await fetch(`${DASH}/api/auth/sign-out`, { method: 'POST', credentials: 'include' }); } catch { /* Continue to dashboard sign-in. */ }
    await disconnect();
    window.location.assign(`${DASH}/login`);
  }
  return (
    <aside className="flex min-h-[calc(100dvh-7rem)] flex-col rounded-2xl border border-line bg-surface/75 p-3 shadow-[0_16px_50px_rgba(0,0,0,0.16)]">
      <div className="px-3 pb-3 pt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/35">Browse</div>
      <nav aria-label="Catalog" className="flex flex-row gap-1.5 overflow-x-auto lg:flex-col lg:gap-1">
        {TABS.map(({ id, icon: Icon }) => {
          const isActive = id === active;
          return <button key={id} type="button" aria-current={isActive ? 'page' : undefined} onClick={() => onChange(id)} className={`inline-flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-left text-[13px] font-semibold transition ${isActive ? 'border border-accent/20 bg-accent/[0.10] text-accent shadow-[0_4px_18px_rgba(97,229,255,0.08)]' : 'border border-transparent text-white/60 hover:bg-hover hover:text-white'}`}>
            <Icon className="h-[18px] w-[18px]" aria-hidden />{t.nav[id]}
          </button>;
        })}
      </nav>
      <div className="my-4 border-t border-white/[0.07]" />
      <button type="button" onClick={() => setLibraryOpen((open) => !open)} aria-expanded={libraryOpen} className="flex items-center justify-between px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/35 hover:text-white/60">
        My Library <ChevronUp className={`h-3.5 w-3.5 transition ${libraryOpen ? '' : 'rotate-180'}`} />
      </button>
      {libraryOpen && <nav aria-label="My Library" className="space-y-1">
        <button type="button" onClick={() => onChange('movies')} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] text-white/60 transition hover:bg-hover hover:text-white"><Heart className="h-[17px] w-[17px] text-white/45" />My Favorites</button>
        <button type="button" onClick={() => onChange('movies')} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] text-white/60 transition hover:bg-hover hover:text-white"><PlayCircle className="h-[17px] w-[17px] text-white/45" />Continue Watching</button>
        <button type="button" onClick={() => onChange('movies')} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] text-white/60 transition hover:bg-hover hover:text-white"><Sparkles className="h-[17px] w-[17px] text-white/45" />Recently Added</button>
      </nav>}
      <div className="mt-auto pt-5">
        <div className="mb-3 border-t border-white/[0.07]" />
        <div className="relative">
          {menuOpen && <button aria-label="Close account menu" className="fixed inset-0 z-40 cursor-default" onClick={() => setMenuOpen(false)} />}
          {menuOpen && <div className="absolute bottom-[calc(100%+8px)] left-0 z-50 w-full overflow-hidden rounded-xl border border-line bg-[#171b23] p-1.5 shadow-2xl">
            <a href={`${DASH}/dashboard/subscription`} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[12px] text-white/85 hover:bg-white/[0.07]"><CircleUserRound className="h-4 w-4 text-accent" />My Subscription<ExternalLink className="ml-auto h-3 w-3 text-white/30" /></a>
            <a href={`${DASH}/dashboard/support`} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[12px] text-white/85 hover:bg-white/[0.07]"><HelpCircle className="h-4 w-4 text-accent" />Help &amp; Support<ExternalLink className="ml-auto h-3 w-3 text-white/30" /></a>
            <div className="my-1 border-t border-white/10" />
            <button type="button" onClick={() => void handleSignOut()} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[12px] text-red-300 hover:bg-red-500/10"><LogOut className="h-4 w-4" />Sign out</button>
          </div>}
          <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} className="flex w-full items-center gap-3 rounded-xl border border-line bg-white/[0.025] p-3 text-left transition hover:border-accent/30 hover:bg-white/[0.05]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-accent/20 bg-accent/10 text-accent"><CircleUserRound className="h-[18px] w-[18px]" /></span>
            <span className="min-w-0 flex-1"><span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-white/35">Signed in as</span><span className="mt-0.5 block truncate text-[12px] font-semibold text-white/90">{subscriberName}</span></span>
            <ChevronUp className={`h-4 w-4 shrink-0 text-white/35 transition ${menuOpen ? '' : 'rotate-180'}`} />
          </button>
        </div>
      </div>
    </aside>
  );
}

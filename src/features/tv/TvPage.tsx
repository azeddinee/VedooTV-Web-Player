import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { CatalogBrowser } from '../../components/media/CatalogBrowser';
import { GuidePanel } from './GuidePanel';
import { useCatalogStore } from '../../stores/catalog-store';
import type { Channel } from '../../types/models';
interface TvPageProps { connectionId: string; }
export function TvPage({ connectionId }: TvPageProps) {
  const [showGuide, setShowGuide] = useState(false);
  const allEntry = useCatalogStore((state) => state.streams['tv:all']);
  const ensureAllStreams = useCatalogStore((state) => state.ensureAllStreams);
  const channels = (allEntry?.data ?? []).filter((item): item is Channel => 'epgId' in item);
  return <div className="space-y-5">
    <div className="flex justify-end"><button type="button" onClick={() => { setShowGuide((value) => !value); if (!showGuide) void ensureAllStreams('tv'); }} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${showGuide ? 'border-accent/30 bg-accent/10 text-accent' : 'border-line bg-surface text-white/70 hover:border-accent/30 hover:text-white'}`}><CalendarDays className="h-4 w-4" />{showGuide ? 'Hide Guide' : 'TV Guide'}</button></div>
    {showGuide && <GuidePanel connectionId={connectionId} channels={channels} />}
    <CatalogBrowser type="tv" variant="channel" connectionId={connectionId} />
  </div>;
}

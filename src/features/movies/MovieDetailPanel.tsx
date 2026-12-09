import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Clock3, Play, Star } from 'lucide-react';
import { getVodDetail } from '../../lib/api';
import { usePlayerStore } from '../../stores/player-store';
import type { Movie, VodDetail } from '../../types/models';
import { ErrorState, DetailSkeleton } from '../../components/media/StatusViews';
interface Props { summary: Movie; connectionId: string; onBack: () => void; }
export function MovieDetailPanel({ summary, connectionId, onBack }: Props) {
  const openPlayer = usePlayerStore((state) => state.open);
  const [detail, setDetail] = useState<VodDetail | null>(null);
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  useEffect(() => {
    let active = true;
    setStatus('loading');
    getVodDetail(connectionId, summary.id).then((data) => { if (active) { setDetail(data); setStatus('success'); } })
      .catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [connectionId, summary.id]);
  return <div className="space-y-6">
    <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-white hover:bg-hover"><ArrowLeft className="h-4 w-4" />Back to Movies</button>
    {status === 'loading' ? <DetailSkeleton /> : status === 'error' ? <ErrorState onRetry={() => { setStatus('loading'); getVodDetail(connectionId, summary.id).then((d) => { setDetail(d); setStatus('success'); }).catch(() => setStatus('error')); }} /> : detail && <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="relative min-h-[360px] bg-[#0d1118]">
        {detail.coverBig && <img src={detail.coverBig} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25 blur-sm" />}
        <div className="relative flex min-h-[360px] flex-col justify-start gap-5 bg-gradient-to-t from-[#0a0c10] via-[#0a0c10]/80 to-transparent p-6 sm:flex-row sm:items-center sm:p-9">
          <div className="w-36 shrink-0 overflow-hidden rounded-xl border border-white/10 shadow-2xl sm:w-48">
            <img src={detail.coverBig || summary.logo || ''} alt={detail.name || summary.name} className="aspect-[2/3] w-full object-cover" />
          </div>
          <div className="max-w-3xl pb-1">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-accent">Movie details</p>
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">{detail.name || summary.name}</h2>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-white/55">
              {detail.releaseDate && <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{detail.releaseDate}</span>}
              {detail.duration && <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{detail.duration}</span>}
              {detail.genre && <span>{detail.genre}</span>}
              {detail.rating && <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 text-amber-300" />{detail.rating}</span>}
            </div>
            <button type="button" onClick={() => openPlayer({ kind: 'movie', catalogType: 'movies', id: summary.id, name: detail.name || summary.name, image: detail.coverBig || summary.logo })} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-accent-fg shadow-lg shadow-cyan-950/30 transition hover:-translate-y-0.5 hover:bg-accent/90"><Play className="h-4 w-4 fill-current" />Start Watching</button>
          </div>
        </div>
      </div>
      <div className="grid gap-6 p-6 sm:grid-cols-[1.4fr_1fr] sm:p-8">
        <div><h3 className="text-sm font-semibold text-white">Overview</h3><p className="mt-2 text-[13px] leading-7 text-white/65">{detail.plot || 'Description is not available for this title.'}</p></div>
        <div className="space-y-4">
          {detail.cast && <div><h3 className="text-sm font-semibold text-white">Cast</h3><p className="mt-2 text-[13px] leading-6 text-white/60">{detail.cast}</p></div>}
          {detail.director && <div><h3 className="text-sm font-semibold text-white">Director</h3><p className="mt-1 text-[13px] text-white/60">{detail.director}</p></div>}
        </div>
      </div>
    </div>}
  </div>;
}

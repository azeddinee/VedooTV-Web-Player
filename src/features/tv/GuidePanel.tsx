import { useEffect, useState } from 'react';
import { CalendarDays, Clock3, Tv } from 'lucide-react';
import { getChannelEpg } from '../../lib/api';
import type { Channel, EpgProgram } from '../../types/models';
interface Props { connectionId: string; channels: Channel[]; }
function time(value: string | null): string { if (!value) return '—'; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date); }
export function GuidePanel({ connectionId, channels }: Props) {
  const [selectedId, setSelectedId] = useState(channels[0]?.id ?? '');
  const [programs, setPrograms] = useState<EpgProgram[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const selected = channels.find((channel) => channel.id === selectedId) ?? channels[0];
  useEffect(() => { const first = channels[0]; if (first && !channels.some((channel) => channel.id === selectedId)) setSelectedId(first.id); }, [channels, selectedId]);
  useEffect(() => {
    if (!selected) return;
    let active = true; setLoading(true); setError(false); setPrograms([]);
    getChannelEpg(connectionId, selected.id).then((items) => { if (active) setPrograms(items); }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [connectionId, selected?.id]);
  return <section className="overflow-hidden rounded-2xl border border-line bg-surface">
    <div className="flex items-center gap-2 border-b border-line px-4 py-3"><CalendarDays className="h-4 w-4 text-accent" /><h2 className="text-sm font-semibold text-white">TV Guide</h2><span className="ml-auto text-[11px] text-white/40">Programme schedule</span></div>
    <div className="grid min-h-[300px] md:grid-cols-[240px_1fr]">
      <nav aria-label="Guide channels" className="scroll-slim max-h-[360px] overflow-y-auto border-b border-line p-2 md:border-b-0 md:border-r">
        {channels.map((channel) => <button key={channel.id} type="button" onClick={() => setSelectedId(channel.id)} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition ${selected?.id === channel.id ? 'bg-accent/10 text-accent' : 'text-white/65 hover:bg-white/[0.05] hover:text-white'}`}>
          {channel.logo ? <img src={channel.logo} alt="" className="h-7 w-10 rounded bg-white object-contain p-1" /> : <span className="flex h-7 w-10 items-center justify-center rounded bg-white/5"><Tv className="h-4 w-4" /></span>}
          <span className="min-w-0 truncate">{channel.name}</span>
        </button>)}
        {channels.length === 0 && <p className="p-3 text-xs text-white/45">Loading channels…</p>}
      </nav>
      <div className="p-4 sm:p-5">
        <h3 className="text-base font-semibold text-white">{selected?.name ?? 'Select a channel'}</h3>
        <p className="mt-1 text-[11px] text-white/40">Upcoming programmes</p>
        {loading ? <div className="mt-5 space-y-3">{[1,2,3].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-white/[0.04]" />)}</div> : error ? <p className="mt-6 rounded-lg border border-line p-4 text-sm text-white/55">The provider could not load the guide for this channel.</p> : programs.length ? <div className="mt-4 divide-y divide-white/5">{programs.map((program) => <article key={program.id} className="flex gap-4 py-3"><div className="w-24 shrink-0 text-xs font-semibold text-accent"><Clock3 className="mr-1 inline h-3.5 w-3.5" />{time(program.start)}<span className="block pl-5 pt-1 text-[10px] font-normal text-white/35">{time(program.end)}</span></div><div className="min-w-0"><h4 className="text-sm font-medium text-white">{program.title}</h4>{program.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-white/45">{program.description}</p>}</div></article>)}</div> : <div className="mt-6 rounded-lg border border-dashed border-white/10 p-6 text-center"><CalendarDays className="mx-auto h-6 w-6 text-white/25" /><p className="mt-2 text-sm text-white/55">No programme data is available from the provider for this channel.</p></div>}
      </div>
    </div>
  </section>;
}
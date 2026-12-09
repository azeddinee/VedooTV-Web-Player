import { useEffect, useState } from 'react';
import { CalendarDays, Clock3, Play } from 'lucide-react';
import { getChannelEpg } from '../../lib/api';
import type { EpgProgram } from '../../types/models';

interface Props { connectionId: string; channelId: string; onReplay: (program: EpgProgram) => void; }
interface GuideResult { channelId: string; items: EpgProgram[]; failed: boolean; now: number; }
function formatTime(value: string | null): string {
  if (!value) return '--:--';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
}

export function ChannelGuide({ connectionId, channelId, onReplay }: Props) {
  const [result, setResult] = useState<GuideResult | null>(null);
  const [currentProgram, setCurrentProgram] = useState<EpgProgram | null>(null);

  useEffect(() => {
    let active = true;
    setCurrentProgram(null);
    getChannelEpg(connectionId, channelId)
      .then((items) => {
        if (!active) return;
        const valid = items.filter((item) => item.start && item.end);
        const current = valid.filter((item) => new Date(item.start!).getTime() <= Date.now() && new Date(item.end!).getTime() > Date.now());
        const upcoming = valid.filter((item) => new Date(item.start!).getTime() > Date.now()).sort((a, b) => new Date(a.start!).getTime() - new Date(b.start!).getTime());
        const past = valid.filter((item) => new Date(item.end!).getTime() <= Date.now()).sort((a, b) => new Date(b.start!).getTime() - new Date(a.start!).getTime());
        const ordered = [...upcoming, ...past];
        setResult({ channelId, items: ordered, failed: false, now: Date.now() });
        setCurrentProgram(current[0] ?? null);
      })
      .catch(() => { if (active) { setCurrentProgram(null); setResult({ channelId, items: [], failed: true, now: Date.now() }); } });
    return () => { active = false; };
  }, [connectionId, channelId]);

  const loading = result?.channelId !== channelId;
  const failed = !loading && result.failed;
  const programs = !loading && result?.channelId === channelId ? result.items : [];
  const now = result?.channelId === channelId ? result.now : 0;
  const upcoming = programs.filter((program) => program.start && new Date(program.start).getTime() > now);
  const past = programs.filter((program) => program.end && new Date(program.end).getTime() <= now);
  return <div className="rounded-b-xl border border-t-0 border-line bg-[#11151c] px-3 py-3">
    <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-accent/80">
      <CalendarDays className="h-3 w-3" /> TV Guide <span className="ml-auto normal-case tracking-normal text-white/35">Scroll to browse schedule</span>
    </div>
    {loading ? <p className="text-[11px] text-white/35">Loading schedule…</p>
      : failed ? <p className="text-[11px] text-white/35">Guide unavailable</p>
      : programs.length || currentProgram ? <>
        <div className="mb-2 rounded-lg border border-accent/35 bg-accent/[0.09] px-2 py-2.5">
          <div className="mb-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-accent"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> On Now <span className="ml-auto text-white/45">Always visible</span></div>
          {currentProgram ? <div className="flex items-center gap-2 text-[11px]"><span className="w-[76px] shrink-0 text-accent/80"><Clock3 className="mr-1 inline h-3 w-3" />{formatTime(currentProgram.start)}</span><div className="min-w-0 flex-1"><p className="line-clamp-2 font-semibold text-white">{currentProgram.title}</p>{currentProgram.description && <p className="mt-0.5 line-clamp-1 text-[10px] text-white/40">{currentProgram.description}</p>}</div></div> : <p className="text-[11px] text-white/40">No programme currently listed.</p>}
        </div>
        <div className="scroll-slim max-h-[260px] space-y-2 overflow-y-auto pr-1">
          {upcoming.length > 0 && <section><p className="sticky top-0 z-[1] mb-1 bg-[#11151c] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-white/40">Upcoming</p>{upcoming.map((program) => <div key={program.id} className="flex items-center gap-2 rounded-lg px-2 py-2 text-[11px] transition hover:bg-white/[0.04]"><span className="w-[76px] shrink-0 text-accent/80"><Clock3 className="mr-1 inline h-3 w-3" />{formatTime(program.start)}</span><div className="min-w-0 flex-1"><p className="line-clamp-2 font-medium text-white">{program.title}</p>{program.description && <p className="mt-0.5 line-clamp-1 text-[10px] text-white/35">{program.description}</p>}</div><span className="shrink-0 text-[9px] font-semibold uppercase text-white/40">Upcoming</span></div>)}</section>}
          {past.length > 0 && <section><p className="sticky top-0 z-[1] mb-1 bg-[#11151c] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-white/40">Previously aired</p>{past.map((program) => <div key={program.id} className="flex items-center gap-2 rounded-lg px-2 py-2 text-[11px] transition hover:bg-white/[0.04]"><span className="w-[76px] shrink-0 text-accent/80"><Clock3 className="mr-1 inline h-3 w-3" />{formatTime(program.start)}</span><div className="min-w-0 flex-1"><p className="line-clamp-2 text-white/75">{program.title}</p>{program.description && <p className="mt-0.5 line-clamp-1 text-[10px] text-white/35">{program.description}</p>}</div><button type="button" onClick={() => onReplay(program)} className="inline-flex shrink-0 items-center gap-1 rounded-md border border-accent/25 bg-accent/[0.08] px-2 py-1.5 text-[10px] font-semibold text-accent transition hover:bg-accent/15"><Play className="h-3 w-3" /> Replay</button></div>)}</section>}
          {!upcoming.length && !past.length && <p className="px-2 py-2 text-[11px] text-white/35">No other programme information available.</p>}
        </div>
      </> : <p className="text-[11px] text-white/35">No programme information available.</p>}
  </div>;
}

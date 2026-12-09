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

  useEffect(() => {
    let active = true;
    getChannelEpg(connectionId, channelId)
      .then((items) => {
        if (!active) return;
        const valid = items.filter((item) => item.start && item.end);
        const current = valid.filter((item) => new Date(item.start!).getTime() <= Date.now() && new Date(item.end!).getTime() > Date.now());
        const upcoming = valid.filter((item) => new Date(item.start!).getTime() > Date.now()).sort((a, b) => new Date(a.start!).getTime() - new Date(b.start!).getTime());
        const past = valid.filter((item) => new Date(item.end!).getTime() <= Date.now()).sort((a, b) => new Date(b.start!).getTime() - new Date(a.start!).getTime());
        const ordered = [...current, ...upcoming, ...past];
        setResult({ channelId, items: ordered, failed: false, now: Date.now() });
      })
      .catch(() => { if (active) setResult({ channelId, items: [], failed: true, now: Date.now() }); });
    return () => { active = false; };
  }, [connectionId, channelId]);

  const loading = result?.channelId !== channelId;
  const failed = !loading && result.failed;
  const programs = !loading && result?.channelId === channelId ? result.items : [];
  const now = result?.channelId === channelId ? result.now : 0;
  return <div className="rounded-b-xl border border-t-0 border-line bg-[#11151c] px-3 py-3">
    <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-accent/80">
      <CalendarDays className="h-3 w-3" /> TV Guide <span className="ml-auto normal-case tracking-normal text-white/35">Scroll to browse schedule</span>
    </div>
    {loading ? <p className="text-[11px] text-white/35">Loading schedule…</p>
      : failed ? <p className="text-[11px] text-white/35">Guide unavailable</p>
      : programs.length ? <div className="scroll-slim max-h-[300px] space-y-1 overflow-y-auto pr-1">
        {programs.map((program) => {
          const endedAt = program.end ? new Date(program.end).getTime() : Number.NaN;
          const replayable = Number.isFinite(endedAt) && endedAt < now;
          return <div key={program.id} className="flex items-center gap-2 rounded-lg px-2 py-2 text-[11px] transition hover:bg-white/[0.04]">
            <span className="w-[76px] shrink-0 text-accent/80"><Clock3 className="mr-1 inline h-3 w-3" />{formatTime(program.start)}</span>
            <div className="min-w-0 flex-1">
              <p className={`line-clamp-2 ${replayable ? 'text-white/75' : 'font-medium text-white'}`}>{program.title}</p>
              {program.description && <p className="mt-0.5 line-clamp-1 text-[10px] text-white/35">{program.description}</p>}
            </div>
            {replayable && <button type="button" onClick={() => onReplay(program)} className="inline-flex shrink-0 items-center gap-1 rounded-md border border-accent/25 bg-accent/[0.08] px-2 py-1.5 text-[10px] font-semibold text-accent transition hover:bg-accent/15"><Play className="h-3 w-3" /> Replay</button>}
            {!replayable && <span className="shrink-0 text-[9px] font-semibold uppercase tracking-wide text-red-300/70">{program.start && new Date(program.start).getTime() <= now ? 'On now' : 'Upcoming'}</span>}
          </div>;
        })}
      </div> : <p className="text-[11px] text-white/35">No programme information available.</p>}
  </div>;
}

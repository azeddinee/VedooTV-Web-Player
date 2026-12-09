import { useEffect, useState } from 'react';
import { CalendarDays, Clock3 } from 'lucide-react';
import { getChannelEpg } from '../../lib/api';
import type { EpgProgram } from '../../types/models';

interface Props { connectionId: string; channelId: string; }
function formatTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
}

export function ChannelGuide({ connectionId, channelId }: Props) {
  const [programs, setPrograms] = useState<EpgProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true); setFailed(false);
    getChannelEpg(connectionId, channelId)
      .then((items) => { if (active) setPrograms(items.slice(0, 3)); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [connectionId, channelId]);

  return <div className="min-h-[76px] rounded-b-xl border border-t-0 border-line bg-[#11151c] px-3 py-2.5">
    <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-accent/80">
      <CalendarDays className="h-3 w-3" /> TV Guide
    </div>
    {loading ? <p className="text-[11px] text-white/35">Loading schedule…</p>
      : failed ? <p className="text-[11px] text-white/35">Guide unavailable</p>
      : programs.length ? <div className="space-y-2">
        {programs.map((program) => <div key={program.id} className="flex gap-2 text-[11px]">
          <span className="w-[72px] shrink-0 text-accent/80"><Clock3 className="mr-1 inline h-3 w-3" />{formatTime(program.start)}</span>
          <span className="min-w-0 line-clamp-2 text-white/75">{program.title}</span>
        </div>)}
      </div> : <p className="text-[11px] text-white/35">No programme information available.</p>}
  </div>;
}

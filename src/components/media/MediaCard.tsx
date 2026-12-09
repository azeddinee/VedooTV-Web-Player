import { useEffect, useState } from 'react';
import { Clapperboard, Star, Tv, Heart, Radio } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getChannelEpg } from '../../lib/api';
import type { EpgProgram } from '../../types/models';
import { resolveLocalChannelLogo } from './channelLogos';

export type CardVariant = 'channel' | 'poster';
const FALLBACK_ICONS: Record<CardVariant, LucideIcon> = { channel: Tv, poster: Clapperboard };
function logoFallback(name: string): string | null { return resolveLocalChannelLogo(name); }

interface Props {
  title: string;
  imageUrl: string | null;
  variant: CardVariant;
  subtitle?: string | null;
  badge?: string | null;
  onClick?: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  connectionId?: string;
  channelId?: string;
}

function ChannelNow({ connectionId, channelId }: { connectionId: string; channelId: string }) {
  const [program, setProgram] = useState<EpgProgram | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    getChannelEpg(connectionId, channelId)
      .then((items) => {
        if (!active) return;
        const now = Date.now();
        const current = items.find((item) => item.start && item.end &&
          new Date(item.start).getTime() <= now && new Date(item.end).getTime() > now);
        setProgram(current ?? null);
      })
      .catch(() => { if (active) setProgram(null); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [connectionId, channelId]);

  return (
    <div className="mt-1.5 flex min-w-0 items-start gap-1.5">
      <span className="inline-flex shrink-0 items-center gap-1 rounded bg-red-600/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-red-300">
        <Radio className="h-2.5 w-2.5" /> On Now
      </span>
      <span title={program?.title ?? undefined} className="min-w-0 truncate pt-0.5 text-[10px] text-white/55">
        {!loaded ? 'Loading EPG…' : program?.title ?? 'No current EPG'}
      </span>
    </div>
  );
}

export function MediaCard({ title, imageUrl, variant, subtitle, badge, onClick, isFavorite, onToggleFavorite, connectionId, channelId }: Props) {
  const [imageFailed, setImageFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const FallbackIcon = FALLBACK_ICONS[variant];
  const fallbackLogo = variant === 'channel' ? logoFallback(title) : null;
  const chosenImage = imageFailed && fallbackLogo ? fallbackLogo : imageUrl || fallbackLogo;
  const showImage = chosenImage !== null && !(fallbackFailed && chosenImage === fallbackLogo) && !(imageFailed && chosenImage === imageUrl);
  const interactive = typeof onClick === 'function';
  const Wrapper = interactive ? 'button' : 'div';

  return (
    <div className={`relative min-w-0 overflow-hidden rounded-[14px] border border-line bg-surface transition duration-200 hover:border-accent/30 ${variant === 'channel' ? 'w-full' : ''}`}>
      <Wrapper {...(interactive ? { type: 'button' as const, onClick } : {})} title={title} className={`group w-full min-w-0 overflow-hidden text-left ${variant === 'channel' ? 'flex items-center gap-3' : ''} ${interactive ? 'cursor-pointer hover:bg-hover' : ''}`}>
        <div className={`relative flex items-center justify-center bg-surface-raised ${variant === 'channel' ? 'h-[76px] w-[116px] shrink-0 p-3 sm:h-[84px] sm:w-[136px]' : 'aspect-[2/3] w-full p-0'}`}>
          {showImage ? <img src={chosenImage as string} alt="" loading="lazy" decoding="async" onError={() => { if (chosenImage === imageUrl && fallbackLogo) setImageFailed(true); else if (chosenImage === fallbackLogo) setFallbackFailed(true); else setImageFailed(true); }} className={`h-full w-full ${variant === 'channel' ? 'object-contain' : 'object-cover'}`} /> : <FallbackIcon className="h-8 w-8 text-white/20" />}
          {badge && <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-medium text-white"><Star className="h-3 w-3" />{badge}</span>}
        </div>
        <div className={`min-w-0 flex-1 py-2.5 ${variant === 'channel' ? 'pl-0 pr-3 text-left' : 'px-2.5'}`}>
          <p title={title || undefined} className={`text-[13px] font-medium leading-tight text-white ${variant === 'channel' ? 'truncate pr-8' : 'line-clamp-2 min-h-[2rem]'}`}>{title || '…'}</p>
          {variant === 'channel' && connectionId && channelId
            ? <ChannelNow connectionId={connectionId} channelId={channelId} />
            : subtitle && <p title={subtitle} className="mt-1 truncate text-[11px] text-white/46">{subtitle}</p>}
        </div>
      </Wrapper>
      {onToggleFavorite && <button type="button" aria-label={isFavorite ? 'Remove from My Favorites' : 'Add to My Favorites'} title={isFavorite ? 'Remove from My Favorites' : 'Add to My Favorites'} onClick={onToggleFavorite} className={`absolute right-2 top-2 z-10 rounded-lg border p-1.5 shadow-lg backdrop-blur transition ${isFavorite ? 'border-rose-400/30 bg-rose-500/90 text-white' : 'border-white/15 bg-black/65 text-white/80 hover:border-rose-300/50 hover:text-rose-200'}`}><Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} /></button>}
    </div>
  );
}

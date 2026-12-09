import { useState } from 'react';
import { Clapperboard, Star, Tv } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
export type CardVariant = 'channel' | 'poster';
const FALLBACK_ICONS: Record<CardVariant, LucideIcon> = { channel: Tv, poster: Clapperboard };
const CHANNEL_LOGOS: Array<[RegExp, string]> = [
  [/\babc\b/i, 'abc-us.png'], [/\bcbs\b/i, 'cbs-logo-white-us.png'], [/\bfox\b/i, 'fox-us.png'], [/\bnbc\b/i, 'nbc-us.png'],
  [/\bcnn\b/i, 'cnn-us.png'], [/\bespn\b/i, 'espn-us.png'], [/\bpbs\b/i, 'pbs-us.png'], [/\bthe cw\b|\bcw\b/i, 'the-cw-us.png'],
  [/univision/i, 'univision-us.png'], [/telemundo/i, 'telemundo-us.png'], [/discovery/i, 'discovery-channel-us.png'],
  [/history/i, 'history-channel-us.png'], [/nick(elodeon)?/i, 'nickelodeon-us.png'], [/cartoon network/i, 'cartoon-network-us.png'],
  [/hbo/i, 'hbo-us.png'], [/amc/i, 'amc-us.png'], [/tnt/i, 'tnt-us.png'], [/tbs/i, 'tbs-us.png'],
  [/fx\b/i, 'fx-us.png'], [/usa network/i, 'usa-us.png'], [/weather channel/i, 'weather-channel-us.png'],
];
function logoFallback(name: string): string | null {
  const match = CHANNEL_LOGOS.find(([pattern]) => pattern.test(name));
  return match ? `https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/united-states/${match[1]}` : null;
}
interface MediaCardProps { title: string; imageUrl: string | null; variant: CardVariant; subtitle?: string | null; badge?: string | null; onClick?: () => void; }
export function MediaCard({ title, imageUrl, variant, subtitle, badge, onClick }: MediaCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const FallbackIcon = FALLBACK_ICONS[variant];
  const fallbackLogo = variant === 'channel' ? logoFallback(title) : null;
  const chosenImage = imageFailed && fallbackLogo ? fallbackLogo : imageUrl || fallbackLogo;
  const showImage = chosenImage !== null && !(fallbackFailed && chosenImage === fallbackLogo) && !(imageFailed && chosenImage === imageUrl);
  const interactive = typeof onClick === 'function';
  const Wrapper = interactive ? 'button' : 'div';
  return <Wrapper {...(interactive ? { type: 'button' as const, onClick } : {})} title={title} className={`group ${variant === 'channel' ? 'w-[148px] shrink-0 sm:w-[168px]' : 'w-full min-w-0'} overflow-hidden rounded-[14px] border border-line bg-surface text-left transition duration-200 ${interactive ? 'cursor-pointer hover:-translate-y-1 hover:border-accent/35 hover:bg-hover hover:shadow-[0_12px_32px_rgba(0,0,0,0.28)]' : ''}`}>
    <div className={`relative flex w-full items-center justify-center bg-surface-raised ${variant === 'channel' ? 'aspect-video p-4' : 'aspect-[2/3] p-0'}`}>
      {showImage ? <img src={chosenImage as string} alt="" loading="lazy" decoding="async" onError={() => { if (chosenImage === imageUrl && fallbackLogo) setImageFailed(true); else if (chosenImage === fallbackLogo) setFallbackFailed(true); else setImageFailed(true); }} className={`h-full w-full ${variant === 'channel' ? 'object-contain' : 'object-cover'}`} /> : <FallbackIcon className="h-8 w-8 text-white/20" aria-hidden />}
      {badge && <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-medium text-white backdrop-blur"><Star className="h-3 w-3 text-white/80" />{badge}</span>}
    </div>
    <div className="px-2.5 py-2.5"><p title={title || undefined} className="line-clamp-2 min-h-[2rem] text-[13px] font-medium leading-tight text-white">{title || '…'}</p>{subtitle && <p title={subtitle} className="mt-1 truncate text-[11px] text-white/46">{subtitle}</p>}</div>
  </Wrapper>;
}

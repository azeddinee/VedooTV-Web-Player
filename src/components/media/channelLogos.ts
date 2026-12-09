import { CHANNEL_LOGO_INDEX } from './channelLogoIndex';

const ALIASES: Record<string, string> = {
  thecw: 'cw',
  cbsnews: 'cbs',
  abcnews: 'abc',
  foxbroadcast: 'fox',
  foxnetwork: 'fox',
  nbcnetwork: 'nbc',
  nick: 'nickelodeon',
  cartoonnetwork: 'cartoonnetwork',
  historychannel: 'history',
  discoverychannel: 'discovery',
  weatherchannel: 'weatherchannel',
};

function normalize(value: string): string {
  return value
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/\b(4k|uhd|fhd|hd|sd|hevc|h265|h264|1080p|720p|east|west|eastern|western|backup|alternate)\b/gi, ' ')
    .replace(/^\s*(usa?|us|united states)\s*[:|/\-]+\s*/i, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function resolveLocalChannelLogo(title: string): string | null {
  const key = normalize(title);
  if (!key) return null;
  const direct = CHANNEL_LOGO_INDEX[key];
  if (direct) return direct;
  const alias = ALIASES[key];
  if (alias && CHANNEL_LOGO_INDEX[alias]) return CHANNEL_LOGO_INDEX[alias];
  // A few provider names append a region/city after the network name.
  for (const network of ['abc', 'cbs', 'fox', 'nbc']) {
    if (key.startsWith(network) && CHANNEL_LOGO_INDEX[key]) return CHANNEL_LOGO_INDEX[key];
  }
  return null;
}

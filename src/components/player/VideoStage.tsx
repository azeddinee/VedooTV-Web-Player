import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Captions, Play, RotateCcw, RotateCw } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import { usePlayback, type PlaybackErrorCode } from './usePlayback';

interface Props {
  src: string | null;
  extension: string | null;
  isLive: boolean;
  startAt?: number;
  onProgress?: (currentTime: number, duration: number) => void;
}

const ERROR_MESSAGE_KEY: Record<PlaybackErrorCode, 'unavailable' | 'networkError' | 'unsupportedFormat' | 'generic'> = {
  unavailable: 'unavailable',
  network: 'networkError',
  unsupported: 'unsupportedFormat',
  unknown: 'generic',
};

export function VideoStage({ src, extension, isLive, startAt = 0, onProgress }: Props) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const seekApplied = useRef(false);
  const [canSeek, setCanSeek] = useState(false);
  const {
    phase,
    errorCode,
    retriesLeft,
    retry,
    audioTracks,
    activeAudioTrack,
    selectAudioTrack,
    subtitleTracks,
    activeSubtitleTrack,
    subtitlesEnabled,
    selectSubtitleTrack,
    toggleSubtitles,
  } = usePlayback({ videoRef, src, extension, isLive });

  useEffect(() => {
    seekApplied.current = false;
    const video = videoRef.current;
    if (!video) return;
    const seek = () => {
      if (!seekApplied.current && startAt > 0 && Number.isFinite(video.duration) && video.duration > startAt + 5) {
        video.currentTime = startAt;
        seekApplied.current = true;
      }
    };
    video.addEventListener('loadedmetadata', seek);
    seek();
    return () => video.removeEventListener('loadedmetadata', seek);
  }, [src, startAt]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !onProgress) return;
    const update = () => onProgress(video.currentTime, video.duration);
    video.addEventListener('timeupdate', update);
    video.addEventListener('pause', update);
    return () => {
      video.removeEventListener('timeupdate', update);
      video.removeEventListener('pause', update);
    };
  }, [onProgress]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const updateSeekability = () => {
      setCanSeek(video.seekable.length > 0 || (Number.isFinite(video.duration) && video.duration > 0));
    };
    video.addEventListener('loadedmetadata', updateSeekability);
    video.addEventListener('durationchange', updateSeekability);
    video.addEventListener('progress', updateSeekability);
    video.addEventListener('timeupdate', updateSeekability);
    updateSeekability();
    return () => {
      video.removeEventListener('loadedmetadata', updateSeekability);
      video.removeEventListener('durationchange', updateSeekability);
      video.removeEventListener('progress', updateSeekability);
      video.removeEventListener('timeupdate', updateSeekability);
    };
  }, [src]);

  const seekBy = (seconds: number) => {
    const video = videoRef.current;
    if (!video || !canSeek) return;
    let minimum = 0;
    let maximum = Number.isFinite(video.duration) ? video.duration : video.currentTime;
    if (video.seekable.length > 0) {
      let rangeIndex = video.seekable.length - 1;
      for (let index = 0; index < video.seekable.length; index += 1) {
        if (video.currentTime >= video.seekable.start(index) && video.currentTime <= video.seekable.end(index)) {
          rangeIndex = index;
          break;
        }
      }
      minimum = video.seekable.start(rangeIndex);
      maximum = video.seekable.end(rangeIndex);
    }
    video.currentTime = Math.max(minimum, Math.min(maximum, video.currentTime + seconds));
  };

  const showError = phase === 'error';
  const controlClass = 'pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/75 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur transition hover:bg-black/90 disabled:cursor-not-allowed disabled:opacity-35';

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-black">
      <video ref={videoRef} controls playsInline autoPlay className="h-full w-full" />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {isLive && <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />{t.playback.live}</span>}
          {phase === 'loading' && <span className="inline-flex items-center rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white/70">{t.playback.loading}</span>}
        </div>

        <div className="pointer-events-auto flex max-w-[75%] flex-wrap items-center justify-end gap-1.5">
          {subtitleTracks.length > 0 && (
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={toggleSubtitles} aria-label={t.playback.toggleSubtitles} aria-pressed={subtitlesEnabled} className={`${controlClass} ${subtitlesEnabled ? 'border-accent/70 text-accent' : ''}`}>
                <Captions className="h-4 w-4" aria-hidden />
                <span>CC</span>
              </button>
              <select aria-label={t.playback.subtitles} value={activeSubtitleTrack} onChange={(event) => selectSubtitleTrack(Number(event.target.value))} className="max-w-[9rem] rounded-md border border-white/15 bg-black/75 px-2 py-1.5 text-xs text-white outline-none">
                <option value={-1}>{t.playback.subtitlesOff}</option>
                {subtitleTracks.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}
              </select>
            </div>
          )}
          {audioTracks.length > 1 && activeAudioTrack !== null && (
            <select aria-label={t.playback.audio} value={activeAudioTrack} onChange={(event) => selectAudioTrack(Number(event.target.value))} className="max-w-[9rem] rounded-md border border-white/15 bg-black/75 px-2 py-1.5 text-xs text-white outline-none">
              {audioTracks.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}
            </select>
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-12 z-20 flex justify-center gap-2 px-3">
        <button type="button" onClick={() => seekBy(-10)} disabled={!canSeek} aria-label={t.playback.seekBack} title={t.playback.seekBack} className={controlClass}>
          <RotateCcw className="h-4 w-4" aria-hidden />
          <span>10s</span>
        </button>
        <button type="button" onClick={() => seekBy(10)} disabled={!canSeek} aria-label={t.playback.seekForward} title={t.playback.seekForward} className={controlClass}>
          <RotateCw className="h-4 w-4" aria-hidden />
          <span>10s</span>
        </button>
      </div>

      {phase === 'ready' && <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/35"><button type="button" onClick={() => { const video = videoRef.current; if (video) void video.play().catch(() => undefined); }} className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-bold text-accent-fg shadow-xl transition hover:scale-105 hover:bg-accent/90"><Play className="h-5 w-5 fill-current" />Play movie</button></div>}
      {showError && <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/85 px-6 text-center"><AlertTriangle className="h-7 w-7 text-red-400" /><p className="max-w-md text-[13px] leading-relaxed text-white/80">{t.playback[ERROR_MESSAGE_KEY[errorCode ?? 'unknown']]}{errorCode !== 'unsupported' && retriesLeft === 0 && <span className="block text-xs text-white/46">{t.playback.retriesExhausted}</span>}</p><button type="button" onClick={retry} className="inline-flex items-center gap-2 rounded-[10px] bg-accent px-4 py-2 text-[13px] font-semibold text-accent-fg"><RotateCcw className="h-4 w-4" />{t.catalog.retry}</button></div>}
    </div>
  );
}

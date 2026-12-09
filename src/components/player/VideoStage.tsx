import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { AlertTriangle, Captions, Pause, Play, RotateCcw, RotateCw } from 'lucide-react';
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
  const [isPlaying, setIsPlaying] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const controlsHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    const syncPlaying = () => setIsPlaying(!video.paused && !video.ended);
    video.addEventListener('loadedmetadata', updateSeekability);
    video.addEventListener('durationchange', updateSeekability);
    video.addEventListener('progress', updateSeekability);
    video.addEventListener('timeupdate', updateSeekability);
    video.addEventListener('playing', syncPlaying);
    video.addEventListener('pause', syncPlaying);
    video.addEventListener('ended', syncPlaying);
    updateSeekability();
    syncPlaying();
    return () => {
      video.removeEventListener('loadedmetadata', updateSeekability);
      video.removeEventListener('durationchange', updateSeekability);
      video.removeEventListener('progress', updateSeekability);
      video.removeEventListener('timeupdate', updateSeekability);
      video.removeEventListener('playing', syncPlaying);
      video.removeEventListener('pause', syncPlaying);
      video.removeEventListener('ended', syncPlaying);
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

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  };

  const revealControls = () => {
    setControlsVisible(true);
    if (controlsHideTimer.current) clearTimeout(controlsHideTimer.current);
    controlsHideTimer.current = setTimeout(() => setControlsVisible(false), 2500);
  };

  useEffect(() => () => {
    if (controlsHideTimer.current) clearTimeout(controlsHideTimer.current);
  }, []);

  const hideControls = () => {
    if (controlsHideTimer.current) clearTimeout(controlsHideTimer.current);
    setControlsVisible(false);
  };

  const handlePlayerDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    const target = event.target;
    if (target instanceof Element && target.closest('button, select, input')) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const clickX = event.clientX - bounds.left;
    seekBy(clickX < bounds.width / 2 ? -10 : 10);
  };

  const showError = phase === 'error';
  const controlClass = 'pointer-events-auto inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur-md transition hover:scale-105 hover:bg-black/85 disabled:cursor-not-allowed disabled:opacity-35';
  const mainControlClass = 'pointer-events-auto inline-flex h-20 w-20 items-center justify-center rounded-full bg-white text-black shadow-2xl transition duration-200 hover:scale-110 hover:bg-white/90';
  const controlVisibilityClass = controlsVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-1 opacity-0';

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-black" onDoubleClick={handlePlayerDoubleClick} onMouseMove={revealControls} onMouseLeave={hideControls} onTouchStart={revealControls}>
      <video ref={videoRef} controls playsInline autoPlay className="h-full w-full" />

      <div className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-2.5 transition-all duration-300 ${controlVisibilityClass}`}>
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

      <div className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-3 transition-all duration-300 ${controlVisibilityClass}`}>
        <div className="pointer-events-auto flex items-center gap-7 rounded-full border border-white/10 bg-black/35 px-5 py-4 shadow-2xl backdrop-blur-md sm:gap-9 sm:px-7 sm:py-5">
          <button type="button" onClick={() => seekBy(-10)} disabled={!canSeek} aria-label={t.playback.seekBack} title={t.playback.seekBack} className={`${controlClass} h-16 w-16 flex-col gap-0 px-2 py-2 text-base`}>
            <RotateCcw className="h-7 w-7" aria-hidden />
            <span>10</span>
          </button>
          <button type="button" onClick={togglePlayPause} aria-label={isPlaying ? t.playback.pause : t.playback.play} title={isPlaying ? t.playback.pause : t.playback.play} className={mainControlClass}>
            {isPlaying ? <Pause className="h-9 w-9 fill-current" aria-hidden /> : <Play className="ml-1 h-9 w-9 fill-current" aria-hidden />}
          </button>
          <button type="button" onClick={() => seekBy(10)} disabled={!canSeek} aria-label={t.playback.seekForward} title={t.playback.seekForward} className={`${controlClass} h-16 w-16 flex-col gap-0 px-2 py-2 text-base`}>
            <RotateCw className="h-7 w-7" aria-hidden />
            <span>10</span>
          </button>
        </div>
      </div>

      {phase === 'ready' && <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/35"><button type="button" onClick={() => { const video = videoRef.current; if (video) void video.play().catch(() => undefined); }} className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-bold text-accent-fg shadow-xl transition hover:scale-105 hover:bg-accent/90"><Play className="h-5 w-5 fill-current" />Play movie</button></div>}
      {showError && <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/85 px-6 text-center"><AlertTriangle className="h-7 w-7 text-red-400" /><p className="max-w-md text-[13px] leading-relaxed text-white/80">{t.playback[ERROR_MESSAGE_KEY[errorCode ?? 'unknown']]}{errorCode !== 'unsupported' && retriesLeft === 0 && <span className="block text-xs text-white/46">{t.playback.retriesExhausted}</span>}</p><button type="button" onClick={retry} className="inline-flex items-center gap-2 rounded-[10px] bg-accent px-4 py-2 text-[13px] font-semibold text-accent-fg"><RotateCcw className="h-4 w-4" />{t.catalog.retry}</button></div>}
    </div>
  );
}

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Maximize, Pause, Play, PictureInPicture2, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<'root' | 'subtitles' | 'audio' | 'speed'>('root');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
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
    if (!video) return;
    const update = () => {
      setCurrentTime(video.currentTime || 0);
      setDuration(Number.isFinite(video.duration) ? video.duration : 0);
      onProgress?.(video.currentTime, video.duration);
    };
    video.addEventListener('timeupdate', update);
    video.addEventListener('loadedmetadata', update);
    video.addEventListener('durationchange', update);
    video.addEventListener('pause', update);
    return () => {
      video.removeEventListener('timeupdate', update);
      video.removeEventListener('loadedmetadata', update);
      video.removeEventListener('durationchange', update);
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

  useEffect(() => {
    if (!settingsOpen) return;
    if (controlsHideTimer.current) clearTimeout(controlsHideTimer.current);
    setControlsVisible(true);
  }, [settingsOpen]);

  const hideControls = () => {
    if (controlsHideTimer.current) clearTimeout(controlsHideTimer.current);
    setControlsVisible(false);
  };

  const handlePlayerDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (isLive) return;
    event.preventDefault();
    const target = event.target;
    if (target instanceof Element && target.closest('button, select, input')) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const clickX = event.clientX - bounds.left;
    seekBy(clickX < bounds.width / 2 ? -10 : 10);
  };

  const showError = phase === 'error';
  const mainControlClass = 'pointer-events-auto inline-flex h-20 w-20 items-center justify-center rounded-full bg-white text-black shadow-2xl transition duration-200 hover:scale-110 hover:bg-white/90';
  const controlVisibilityClass = controlsVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-1 opacity-0';

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-black outline-none" tabIndex={0} onClick={(event) => { const target = event.target; if (target instanceof Element && target.closest('button, input, select')) return; event.currentTarget.focus(); togglePlayPause(); }} onKeyDown={(event) => { if (event.code === 'Space' && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); togglePlayPause(); } }} onDoubleClick={handlePlayerDoubleClick} onMouseMove={revealControls} onMouseLeave={hideControls} onTouchStart={revealControls}>
      <video ref={videoRef} playsInline autoPlay className="h-full w-full" />

      <div className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-2.5 transition-all duration-300 ${controlVisibilityClass}`}>
        <div className="flex min-w-0 items-center gap-2">
          {isLive && <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />{t.playback.live}</span>}
          {phase === 'loading' && <span className="inline-flex items-center rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white/70">{t.playback.loading}</span>}
        </div>

        <div className="pointer-events-none" />
      </div>

      <div className={`pointer-events-auto absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pb-2 pt-5 transition-all duration-300 ${controlVisibilityClass}`}>
        <input aria-label="Seek" type="range" min={0} max={duration || 1} step={1} value={Math.min(currentTime, duration || 1)} onChange={(event) => { const video = videoRef.current; if (video) video.currentTime = Number(event.target.value); }} disabled={!canSeek} className="mb-1.5 h-1 w-full cursor-pointer accent-white" />
        <div className="flex h-8 items-center justify-between pr-12 text-white">
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <button type="button" onClick={togglePlayPause} aria-label={isPlaying ? 'Pause' : 'Play'} className="rounded p-1 hover:bg-white/15">{isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}</button>
            <span>{`${Math.floor(currentTime / 3600)}:${String(Math.floor((currentTime % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(currentTime % 60)).padStart(2, '0')} / ${Math.floor(duration / 3600)}:${String(Math.floor((duration % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(duration % 60)).padStart(2, '0')}`}</span>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => { const video = videoRef.current; if (video) { video.muted = !video.muted; setIsMuted(video.muted); } }} aria-label="Toggle mute" className="rounded p-1 hover:bg-white/15">{isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</button>
            <button type="button" onClick={() => { const player = videoRef.current?.parentElement; if (player) void (document.fullscreenElement ? document.exitFullscreen() : player.requestFullscreen()).catch(() => undefined); }} aria-label="Fullscreen" className="rounded p-1 hover:bg-white/15"><Maximize className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      <div className={`pointer-events-auto absolute bottom-2 right-2 z-40 transition-all duration-300 ${controlVisibilityClass}`}>
        <div className="relative">
          <button type="button" onClick={() => { setSettingsOpen((open) => !open); setSettingsSection('root'); revealControls(); }} aria-label="Playback settings" aria-expanded={settingsOpen} className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-transparent text-white transition hover:bg-white/10">
            <Settings className="h-4 w-4" aria-hidden />
          </button>
          {settingsOpen && (
            <div className="absolute bottom-12 right-0 z-40 w-64 overflow-hidden rounded-xl border border-white/10 bg-[#181818]/95 p-1.5 text-white shadow-2xl backdrop-blur-xl">
              {settingsSection === 'root' ? (
                <div className="space-y-0.5">
                  {subtitleTracks.length > 0 && (
                    <button type="button" onClick={() => setSettingsSection('subtitles')} className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm transition hover:bg-white/10">
                      <span>Subtitles/CC</span>
                      <span className="flex min-w-0 items-center gap-2 text-xs text-white/60"><span className="max-w-24 truncate">{subtitlesEnabled && activeSubtitleTrack >= 0 ? subtitleTracks.find((track) => track.id === activeSubtitleTrack)?.name ?? 'On' : 'Off'}</span><ChevronRight className="h-4 w-4 shrink-0" /></span>
                    </button>
                  )}
                  {audioTracks.length > 1 && (
                    <button type="button" onClick={() => setSettingsSection('audio')} className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm transition hover:bg-white/10">
                      <span>Audio track</span>
                      <span className="flex min-w-0 items-center gap-2 text-xs text-white/60"><span className="max-w-24 truncate">{audioTracks.find((track) => track.id === activeAudioTrack)?.name ?? 'Default'}</span><ChevronRight className="h-4 w-4 shrink-0" /></span>
                    </button>
                  )}
                  <button type="button" onClick={() => setSettingsSection('speed')} className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm transition hover:bg-white/10"><span>Playback speed</span><span className="flex items-center gap-2 text-xs text-white/60">{playbackRate === 1 ? 'Normal' : `${playbackRate}×`}<ChevronRight className="h-4 w-4" /></span></button>
                  <button type="button" onClick={() => { const video = videoRef.current; if (video && document.pictureInPictureEnabled && !video.disablePictureInPicture) void (document.pictureInPictureElement ? document.exitPictureInPicture() : video.requestPictureInPicture()).catch(() => undefined); setSettingsOpen(false); }} disabled={!document.pictureInPictureEnabled || Boolean(videoRef.current?.disablePictureInPicture)} className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm transition hover:bg-white/10 disabled:opacity-40"><span>Picture-in-picture</span><PictureInPicture2 className="h-4 w-4 text-white/65" /></button>
                  {subtitleTracks.length === 0 && audioTracks.length <= 1 && <p className="px-3 pb-2 pt-1 text-[11px] text-white/40">No alternate tracks detected</p>}
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 border-b border-white/10 px-2 pb-2 pt-1">
                    <button type="button" onClick={() => setSettingsSection('root')} aria-label="Back to settings" className="rounded-full p-1.5 transition hover:bg-white/10"><ChevronLeft className="h-4 w-4" /></button>
                    <span className="text-sm font-semibold">{settingsSection === 'subtitles' ? 'Subtitles/CC' : settingsSection === 'audio' ? 'Audio track' : 'Playback speed'}</span>
                  </div>
                  <div className="max-h-56 overflow-y-auto py-1">
                    {settingsSection === 'subtitles' && (
                      <>
                        <button type="button" onClick={() => { selectSubtitleTrack(-1); setSettingsOpen(false); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-white/10">
                          <span className="w-4">{!subtitlesEnabled || activeSubtitleTrack < 0 ? <Check className="h-4 w-4" /> : null}</span><span>Off</span>
                        </button>
                        {subtitleTracks.map((track) => (
                          <button key={track.id} type="button" onClick={() => { selectSubtitleTrack(track.id); setSettingsOpen(false); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-white/10">
                            <span className="w-4">{subtitlesEnabled && activeSubtitleTrack === track.id ? <Check className="h-4 w-4" /> : null}</span><span className="truncate">{track.name}</span>
                          </button>
                        ))}
                      </>
                    )}
                    {settingsSection === 'audio' && audioTracks.map((track) => (
                      <button key={track.id} type="button" onClick={() => { selectAudioTrack(track.id); setSettingsOpen(false); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-white/10">
                        <span className="w-4">{activeAudioTrack === track.id ? <Check className="h-4 w-4" /> : null}</span><span className="truncate">{track.name}</span>
                      </button>
                    ))}
                    {settingsSection === 'speed' && [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) => (
                      <button key={rate} type="button" onClick={() => { const video = videoRef.current; if (video) video.playbackRate = rate; setPlaybackRate(rate); setSettingsOpen(false); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-white/10"><span className="w-4">{playbackRate === rate ? <Check className="h-4 w-4" /> : null}</span><span>{rate === 1 ? 'Normal' : `${rate}×`}</span></button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-3 transition-all duration-300 ${controlVisibilityClass}`}>
        <div className="pointer-events-auto flex items-center gap-6 sm:gap-8">
          {!isLive && <button type="button" onClick={() => seekBy(-10)} disabled={!canSeek} aria-label={t.playback.seekBack} title={t.playback.seekBack} className="inline-flex h-14 w-14 flex-col items-center justify-center gap-0 rounded-full border border-white/15 bg-black/65 px-1.5 py-1.5 text-sm font-semibold text-white shadow-lg backdrop-blur-md transition hover:scale-105 hover:bg-black/85 disabled:cursor-not-allowed disabled:opacity-35">
            <RotateCcw className="h-6 w-6" aria-hidden /><span>10</span>
          </button>}
          <button type="button" onClick={togglePlayPause} aria-label={isPlaying ? t.playback.pause : t.playback.play} title={isPlaying ? t.playback.pause : t.playback.play} className={mainControlClass}>
            {isPlaying ? <Pause className="h-9 w-9 fill-current" aria-hidden /> : <Play className="ml-1 h-9 w-9 fill-current" aria-hidden />}
          </button>
          {!isLive && <button type="button" onClick={() => seekBy(10)} disabled={!canSeek} aria-label={t.playback.seekForward} title={t.playback.seekForward} className="inline-flex h-14 w-14 flex-col items-center justify-center gap-0 rounded-full border border-white/15 bg-black/65 px-1.5 py-1.5 text-sm font-semibold text-white shadow-lg backdrop-blur-md transition hover:scale-105 hover:bg-black/85 disabled:cursor-not-allowed disabled:opacity-35">
            <RotateCcw className="h-6 w-6 rotate-180" aria-hidden /><span>10</span>
          </button>}
        </div>
      </div>

      {phase === 'ready' && <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/35"><button type="button" onClick={() => { const video = videoRef.current; if (video) void video.play().catch(() => undefined); }} className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-bold text-accent-fg shadow-xl transition hover:scale-105 hover:bg-accent/90"><Play className="h-5 w-5 fill-current" />Play movie</button></div>}
      {showError && <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/85 px-6 text-center"><AlertTriangle className="h-7 w-7 text-red-400" /><p className="max-w-md text-[13px] leading-relaxed text-white/80">{t.playback[ERROR_MESSAGE_KEY[errorCode ?? 'unknown']]}{errorCode !== 'unsupported' && retriesLeft === 0 && <span className="block text-xs text-white/46">{t.playback.retriesExhausted}</span>}</p><button type="button" onClick={retry} className="inline-flex items-center gap-2 rounded-[10px] bg-accent px-4 py-2 text-[13px] font-semibold text-accent-fg"><RotateCcw className="h-4 w-4" />{t.catalog.retry}</button></div>}
    </div>
  );
}

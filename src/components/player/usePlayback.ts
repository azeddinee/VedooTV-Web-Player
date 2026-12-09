import { useEffect, useRef, useState, type RefObject } from 'react';
import type HlsDefault from 'hls.js';
import type { ErrorData, HlsConfig } from 'hls.js';
import type MpegtsDefault from 'mpegts.js';

export type PlaybackErrorCode = 'unavailable' | 'network' | 'unsupported' | 'unknown';
export type PlaybackEngine = 'hls' | 'mpegts' | 'native';

export interface PlaybackState {
  phase: 'loading' | 'ready' | 'playing' | 'error';
  errorCode?: PlaybackErrorCode;
  retriesLeft: number;
}

export interface AudioTrackOption {
  id: number;
  name: string;
}

export interface SubtitleTrackOption {
  id: number;
  name: string;
}

type NativeAudioTrack = { label: string; language: string; enabled: boolean };
type NativeAudioTrackList = EventTarget & ArrayLike<NativeAudioTrack>;

const MAX_AUTO_RETRIES = 3;
const BACKOFF_MS = [1_000, 2_000, 4_000];

/** Numeric codes kept local: HTMLMediaElement errors lack a typed enum here. */
const MEDIA_ERROR = {
  DECODE: 3,
  SRC_NOT_SUPPORTED: 4,
} as const;

/** Pure engine selection — trivially unit-testable. */
export function selectEngine(extension: string | null): PlaybackEngine {
  const ext = (extension ?? '').toLowerCase();
  if (ext === 'm3u8' || ext === 'm3u') return 'hls';
  if (ext === 'ts') return 'mpegts';
  return 'native';
}

function classifyHlsError(data: ErrorData): PlaybackErrorCode {
  const status = data.response?.code ?? 0;
  if (status === 403 || status === 404 || status === 410) return 'unavailable';
  if (data.details.includes('manifest') || data.details.includes('network')) return 'network';
  return 'unknown';
}

interface UsePlaybackOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  src: string | null;
  extension: string | null;
  isLive: boolean;
}

export interface PlaybackApi extends PlaybackState {
  retry: () => void;
  audioTracks: AudioTrackOption[];
  activeAudioTrack: number | null;
  selectAudioTrack: (id: number) => void;
  subtitleTracks: SubtitleTrackOption[];
  activeSubtitleTrack: number;
  subtitlesEnabled: boolean;
  selectSubtitleTrack: (id: number) => void;
  toggleSubtitles: () => void;
}

/**
 * Owns one playback engine per <video>: dynamic imports on first use,
 * fatal-error classification, automatic retries with backoff, multi-language
 * audio tracks, and full teardown so buffers/workers are released on close.
 *
 * Engines: hls.js for manifests, mpegts.js for raw live TS, native otherwise.
 */
export function usePlayback({ videoRef, src, extension, isLive }: UsePlaybackOptions): PlaybackApi {
  const [state, setState] = useState<PlaybackState>({
    phase: 'loading',
    retriesLeft: MAX_AUTO_RETRIES,
  });
  const [audioTracks, setAudioTracks] = useState<AudioTrackOption[]>([]);
  const [activeAudioTrack, setActiveAudioTrack] = useState<number | null>(null);
  const [subtitleTracks, setSubtitleTracks] = useState<SubtitleTrackOption[]>([]);
  const [activeSubtitleTrack, setActiveSubtitleTrack] = useState(-1);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(false);
  const [attemptToken, setAttemptToken] = useState(0);

  const hlsRef = useRef<HlsDefault | null>(null);
  const mpegtsRef = useRef<MpegtsDefault.Player | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasPlaybackStartedRef = useRef(false);
  const lastSourceRef = useRef<string | null>(null);

  function clearPendingRetry(): void {
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }

  const retry = (): void => {
    clearPendingRetry();
    setState({ phase: 'loading', retriesLeft: MAX_AUTO_RETRIES });
    setAttemptToken((n) => n + 1);
  };

  useEffect(() => {
    const element = videoRef.current;
    if (src === null || element === null) return;

    // Non-null from here on (helps closures inside async attach()).
    const video: HTMLVideoElement = element;
    const engine = selectEngine(extension);
    const syncNativeSubtitleTracks = (): void => {
      if (hlsRef.current !== null) return;
      const nativeTracks = Array.from(video.textTracks);
      const subtitleTracksOnly = nativeTracks
        .map((track, index) => ({ track, index }))
        .filter(({ track }) => track.kind === 'subtitles' || track.kind === 'captions');
      setSubtitleTracks(subtitleTracksOnly.map(({ track, index }) => ({
        id: index,
        name: track.label || track.language || `Subtitles ${subtitleTracksOnly.findIndex((item) => item.index === index) + 1}`,
      })));
      const selected = subtitleTracksOnly.find(({ track }) => track.mode !== 'disabled');
      setActiveSubtitleTrack(selected?.index ?? -1);
      setSubtitlesEnabled(selected?.track.mode === 'showing');
    };
    const nativeTextTracks = video.textTracks;
    const nativeAudioTracks = (video as HTMLVideoElement & { audioTracks?: NativeAudioTrackList }).audioTracks;
    const syncNativeAudioTracks = (): void => {
      if (hlsRef.current !== null || nativeAudioTracks === undefined) return;
      const tracks = Array.from(nativeAudioTracks);
      setAudioTracks(tracks.map((track, index) => ({
        id: index,
        name: track.label || track.language || ('Audio ' + (index + 1)),
      })));
      const selected = tracks.findIndex((track) => track.enabled);
      setActiveAudioTrack(selected >= 0 ? selected : (tracks.length > 0 ? 0 : null));
    };
    nativeTextTracks.addEventListener('addtrack', syncNativeSubtitleTracks);
    nativeTextTracks.addEventListener('removetrack', syncNativeSubtitleTracks);
    nativeTextTracks.addEventListener('change', syncNativeSubtitleTracks);
    video.addEventListener('loadedmetadata', syncNativeSubtitleTracks);
    nativeAudioTracks?.addEventListener('addtrack', syncNativeAudioTracks);
    nativeAudioTracks?.addEventListener('removetrack', syncNativeAudioTracks);
    nativeAudioTracks?.addEventListener('change', syncNativeAudioTracks);
    video.addEventListener('loadedmetadata', syncNativeAudioTracks);
    syncNativeSubtitleTracks();
    syncNativeAudioTracks();
    if (lastSourceRef.current !== src) {
      lastSourceRef.current = src;
      hasPlaybackStartedRef.current = false;
    }
    let disposed = false;
    let autoRetriesUsed = 0;
    let startupTimer: ReturnType<typeof setTimeout> | null = null;

    // Kick off asynchronously so the effect body itself never sets state.
    void queueMicrotask(() => {
      if (!disposed) {
        setState({ phase: 'loading', errorCode: undefined, retriesLeft: MAX_AUTO_RETRIES });
      }
    });

    const handleFatal = (code: PlaybackErrorCode): void => {
      if (disposed) return;
      // Never tear down and restart a movie after it has already started.
      // Providers can emit transient fatal HLS/network errors during playback;
      // restarting the whole element here creates the repeated play/pause loop.
      if (!hasPlaybackStartedRef.current && autoRetriesUsed < MAX_AUTO_RETRIES && code !== 'unsupported') {
        const delay = BACKOFF_MS[Math.min(autoRetriesUsed, BACKOFF_MS.length - 1)];
        autoRetriesUsed += 1;
        setState({
          phase: 'loading',
          errorCode: code,
          retriesLeft: MAX_AUTO_RETRIES - autoRetriesUsed,
        });
        retryTimerRef.current = setTimeout(() => setAttemptToken((n) => n + 1), delay);
      } else {
        clearPendingRetry();
        setState({ phase: 'error', errorCode: code, retriesLeft: 0 });
      }
    };

    const markReady = (): void => {
      if (disposed) return;
      setState((current) => current.phase === 'playing' ? current : { phase: 'ready', retriesLeft: MAX_AUTO_RETRIES });
    };
    video.addEventListener('canplay', markReady);

    const markPlaying = (): void => {
      if (disposed) return;
      hasPlaybackStartedRef.current = true;
      clearPendingRetry();
      if (startupTimer !== null) { clearTimeout(startupTimer); startupTimer = null; }
      setState({ phase: 'playing', errorCode: undefined, retriesLeft: MAX_AUTO_RETRIES });
    };
    video.addEventListener('playing', markPlaying);

    /** Direct files (mp4/mkv/webm…) play through the browser's own pipeline. */
    const attachNative = (): void => {
      const onError = (): void => {
        const mediaError = video.error?.code;
        handleFatal(
          mediaError === MEDIA_ERROR.SRC_NOT_SUPPORTED || mediaError === MEDIA_ERROR.DECODE
            ? 'unsupported'
            : 'network',
        );
      };
      video.addEventListener('error', onError);
      video.src = src as string;
      void video.play().catch(() => undefined); // autoplay rejection is non-fatal
    };

    /** Raw MPEG-TS live streams: browsers can't demux them; mpegts.js does. */
    const attachMpegts = async (): Promise<void> => {
      const mod = await import('mpegts.js');
      if (disposed) return;
      const mpegts = mod.default;
      if (!mpegts.getFeatureList().mseLivePlayback) {
        handleFatal('unsupported');
        return;
      }
      const player = mpegts.createPlayer(
        { type: 'mpegts', isLive, url: src as string },
        { enableWorker: true, liveBufferLatencyChasing: isLive },
      );
      mpegtsRef.current = player;
      player.on(mpegts.Events.ERROR, () => handleFatal('network'));
      player.attachMediaElement(video);
      player.load();
      void video.play().catch(() => undefined);
    };

    /** HLS manifests via hls.js (Safari falls back to its native HLS). */
    const attachHls = async (): Promise<void> => {
      const mod = await import('hls.js');
      if (disposed) return;
      const Hls = mod.default;

      if (!Hls.isSupported()) {
        if (video.canPlayType('application/vnd.apple.mpegurl') !== '') {
          attachNative();
        } else {
          handleFatal('unsupported');
        }
        return;
      }

      const config: Partial<HlsConfig> = {
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 30,
        maxBufferLength: 30,
      };
      const hls = new Hls(config);
      hlsRef.current = hls;

      const syncHlsSubtitleTracks = (): void => {
        if (disposed) return;
        setSubtitleTracks(hls.subtitleTracks.map((track, index) => ({
          id: index,
          name: track.name || track.lang || `Subtitles ${index + 1}`,
        })));
        setActiveSubtitleTrack(hls.subtitleTrack);
        setSubtitlesEnabled(hls.subtitleDisplay && hls.subtitleTrack >= 0);
      };
      const syncAudioTracks = (): void => {
        if (disposed) return;
        setAudioTracks(
          hls.audioTracks.map((track, index) => ({
            id: index,
            name: track.name !== '' ? track.name : (track.lang ?? `Audio ${index + 1}`),
          })),
        );
        setActiveAudioTrack(hls.audioTrack);
      };
      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, syncAudioTracks);
      hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, (_event, data) => setActiveAudioTrack(data.id));
      hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, syncHlsSubtitleTracks);
      hls.on(Hls.Events.SUBTITLE_TRACK_SWITCH, (_event, data) => {
        setActiveSubtitleTrack(data.id);
        setSubtitlesEnabled(hls.subtitleDisplay && data.id >= 0);
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (disposed || !data.fatal) return;
        handleFatal(classifyHlsError(data));
      });

      hls.attachMedia(video);
      hls.loadSource(src as string);
    };

    startupTimer = setTimeout(() => handleFatal('network'), 30_000);

    if (engine === 'hls') {
      void attachHls();
    } else if (engine === 'mpegts') {
      void attachMpegts();
    } else {
      attachNative();
    }

    return () => {
      disposed = true;
      clearPendingRetry();
      if (startupTimer !== null) clearTimeout(startupTimer);
      video.removeEventListener('playing', markPlaying);
      video.removeEventListener('canplay', markReady);
      video.removeEventListener('loadedmetadata', syncNativeSubtitleTracks);
      nativeTextTracks.removeEventListener('addtrack', syncNativeSubtitleTracks);
      nativeTextTracks.removeEventListener('removetrack', syncNativeSubtitleTracks);
      nativeTextTracks.removeEventListener('change', syncNativeSubtitleTracks);
      nativeAudioTracks?.removeEventListener('addtrack', syncNativeAudioTracks);
      nativeAudioTracks?.removeEventListener('removetrack', syncNativeAudioTracks);
      nativeAudioTracks?.removeEventListener('change', syncNativeAudioTracks);
      video.removeEventListener('loadedmetadata', syncNativeAudioTracks);
      hlsRef.current?.destroy();
      hlsRef.current = null;
      mpegtsRef.current?.destroy();
      mpegtsRef.current = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
      setAudioTracks([]);
      setActiveAudioTrack(null);
      setSubtitleTracks([]);
      setActiveSubtitleTrack(-1);
      setSubtitlesEnabled(false);
    };
  }, [videoRef, src, extension, isLive, attemptToken]);

  function selectAudioTrack(id: number): void {
    if (hlsRef.current !== null) {
      hlsRef.current.audioTrack = id;
      return;
    }
    const video = videoRef.current as (HTMLVideoElement & { audioTracks?: NativeAudioTrackList }) | null;
    const tracks = video?.audioTracks;
    if (tracks === undefined || tracks[id] === undefined) return;
    Array.from(tracks).forEach((track, index) => {
      track.enabled = index === id;
    });
    setActiveAudioTrack(id);
  }

  function selectSubtitleTrack(id: number): void {
    const hls = hlsRef.current;
    if (hls !== null) {
      hls.subtitleTrack = id;
      hls.subtitleDisplay = id >= 0;
      setActiveSubtitleTrack(id);
      setSubtitlesEnabled(id >= 0);
      return;
    }

    const video = videoRef.current;
    if (video === null) return;
    const tracks = Array.from(video.textTracks);
    tracks.forEach((track, index) => {
      if (track.kind === 'subtitles' || track.kind === 'captions') {
        track.mode = index === id ? 'showing' : 'disabled';
      }
    });
    setActiveSubtitleTrack(id);
    setSubtitlesEnabled(id >= 0);
  }

  function toggleSubtitles(): void {
    const hls = hlsRef.current;
    if (hls !== null) {
      if (hls.subtitleTrack < 0) {
        if (hls.subtitleTracks.length > 0) selectSubtitleTrack(0);
        return;
      }
      hls.subtitleDisplay = !hls.subtitleDisplay;
      setSubtitlesEnabled(hls.subtitleDisplay);
      return;
    }

    const video = videoRef.current;
    if (video === null) return;
    const tracks = Array.from(video.textTracks);
    const selectedIndex = activeSubtitleTrack >= 0
      ? activeSubtitleTrack
      : tracks.findIndex((track) => track.kind === 'subtitles' || track.kind === 'captions');
    if (selectedIndex < 0 || tracks[selectedIndex] === undefined) return;
    const selected = tracks[selectedIndex];
    selected.mode = selected.mode === 'showing' ? 'hidden' : 'showing';
    setActiveSubtitleTrack(selectedIndex);
    setSubtitlesEnabled(selected.mode === 'showing');
  }

  return {
    ...state,
    retry,
    audioTracks,
    activeAudioTrack,
    selectAudioTrack,
    subtitleTracks,
    activeSubtitleTrack,
    subtitlesEnabled,
    selectSubtitleTrack,
    toggleSubtitles,
  };
}

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Shuffle,
  SkipBack,
  Play,
  Pause,
  SkipForward,
  Repeat,
  Repeat1,
  Zap,
  ListMusic,
  Volume2,
  VolumeX,
  X,
  Heart,
  MoreHorizontal,
} from 'lucide-react';
import { usePlayer } from '../hooks/usePlayer';
import { usePlayerStore } from '../store/usePlayerStore';
import { useLikedSongsStore } from '../store/useLikedSongsStore';
import { useContextMenuStore } from '../store/useContextMenuStore';
import { useNavigate } from 'react-router-dom';
import { usePlayerKeyboardShortcuts } from '../hooks/usePlayerKeyboardShortcuts';
import { formatTime } from '../utils/formatters';
import { IconButton } from './ui/IconButton';
import { YoutubePlayerEngine, type PlaybackEngineHandle } from './YoutubePlayerEngine';
import { recordPlaybackApi } from '../services/historyService';
import { getCachedVideoId, resolveVideoId } from '../lib/youtubeVideoIdCache';
import { useSleepTimerStore } from '../store/useSleepTimerStore';
import { scrobbleApi } from '../services/socialService';
import { PlaybackOptions } from './PlaybackOptions';

interface MiniPlayerProps {
  onExpand?: () => void;
}

export const MiniPlayer: React.FC<MiniPlayerProps> = ({ onExpand }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const youtubeEngineRef = useRef<PlaybackEngineHandle | null>(null);

  const [isLoadingAudio, setIsLoadingAudio] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [scrubTime, setScrubTime] = useState<number | null>(null);

  const navigate = useNavigate();
  const mediaMode = usePlayerStore((state) => state.mediaMode);
  const isFullPlayerOpen = usePlayerStore((state) => state.isFullPlayerOpen);
  const videoSlotRect = usePlayerStore((state) => state.videoSlotRect);
  const playbackRate = usePlayerStore((state) => state.playbackRate);
  const youtubeVideoId = usePlayerStore((state) => state.youtubeVideoId);
  const setYoutubeVideoId = usePlayerStore((state) => state.setYoutubeVideoId);

  usePlayerKeyboardShortcuts();

  const {
    currentSong,
    isPlaying,
    currentTime,
    duration,
    queue,
    volume,
    isMuted,
    isShuffle,
    repeatMode,
    isQueueOpen,
    isAutoplayEnabled,
    isAutoplayLoading,
    autoplayQueue,
    togglePlay,
    pause,
    stop,
    seekTo,
    setDuration,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeatMode,
    toggleAutoplay,
    setCurrentTime,
    handleSongEnd,
    nextSong,
    previousSong,
    toggleQueueOpen,
  } = usePlayer();

  const miniArtworkRef = useRef<HTMLDivElement | null>(null);
  const hasRecordedListenRef = useRef<string | null>(null);
  const hasScrobbledRef = useRef<string | null>(null);
  const [miniSlotRect, setMiniSlotRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);

  useEffect(() => {
    hasRecordedListenRef.current = null;
    hasScrobbledRef.current = null;
  }, [currentSong?._id]);

  useEffect(() => {
    const updateMiniRect = () => {
      if (miniArtworkRef.current) {
        const rect = miniArtworkRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setMiniSlotRect({
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          });
        }
      }
    };

    updateMiniRect();
    window.addEventListener('resize', updateMiniRect);
    window.addEventListener('scroll', updateMiniRect);
    const ro = new ResizeObserver(updateMiniRect);
    if (miniArtworkRef.current) ro.observe(miniArtworkRef.current);

    return () => {
      window.removeEventListener('resize', updateMiniRect);
      window.removeEventListener('scroll', updateMiniRect);
      ro.disconnect();
    };
  }, [currentSong?._id]);

  const isLiked = useLikedSongsStore((state) => (currentSong ? state.isLiked(currentSong._id) : false));
  const toggleLikeSong = useLikedSongsStore((state) => state.toggleLikeSong);
  const openContextMenu = useContextMenuStore((state) => state.openContextMenu);

  const seekRequest = usePlayerStore((state) => state.seekRequest);
  const clearSeekRequest = usePlayerStore((state) => state.clearSeekRequest);

  useEffect(() => {
    setIsLoadingAudio(true);
    setAudioError(null);

    if (currentSong?.youtubeVideoId) {
      setYoutubeVideoId(currentSong.youtubeVideoId);
      return;
    }

    if (!currentSong?._id) {
      setYoutubeVideoId(undefined);
      return;
    }

    // Already resolved (or predictively pre-fetched) — apply instantly so
    // the player portal never unmounts across the transition, which is what
    // lets YoutubePlayerEngine reuse its existing player and just swap
    // videos instead of rebuilding the iframe from scratch.
    const cached = getCachedVideoId(currentSong._id);
    if (cached !== undefined) {
      setYoutubeVideoId(cached);
      return;
    }

    setYoutubeVideoId(undefined);

    let cancelled = false;
    resolveVideoId(currentSong._id)
      .then((videoId) => {
        if (!cancelled) {
          setYoutubeVideoId(videoId);
          if (videoId) {
            usePlayerStore.setState((state) => ({
              currentSong: state.currentSong?._id === currentSong._id
                ? { ...state.currentSong, youtubeVideoId: videoId }
                : state.currentSong,
              queue: state.queue.map((s) => s._id === currentSong._id ? { ...s, youtubeVideoId: videoId } : s),
            }));
          }
        }
      })
      .catch(() => {
        if (!cancelled) setYoutubeVideoId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [currentSong?._id, currentSong?.youtubeVideoId, setYoutubeVideoId]);

  const usingYoutubeEngine = Boolean(youtubeVideoId);
  const usingNativeAudio = youtubeVideoId === null && Boolean(currentSong?.audioUrl);

  // A confirmed "no YouTube match" with no fallback audio_url means neither
  // engine will ever mount for this track, so neither one's onReady/onError
  // fires to clear the spinner — without this it spins forever.
  useEffect(() => {
    if (youtubeVideoId === null && !currentSong?.audioUrl) {
      setIsLoadingAudio(false);
      setAudioError('Playback unavailable for this track');
    }
  }, [youtubeVideoId, currentSong?.audioUrl]);

  // Native fallback engine; the YouTube engine takes the rate as a prop.
  useEffect(() => {
    if (usingNativeAudio && audioRef.current) audioRef.current.playbackRate = playbackRate;
  }, [playbackRate, usingNativeAudio, currentSong?._id, isPlaying]);

  const onSongEnd = () => {
    if (useSleepTimerStore.getState().consumeEndOfTrack()) {
      pause();
      return;
    }
    const currentRepeatMode = usePlayerStore.getState().repeatMode;
    const currentQueue = usePlayerStore.getState().queue;
    if (currentRepeatMode === 'one' || (currentRepeatMode === 'all' && currentQueue.length === 1)) {
      if (usingYoutubeEngine) {
        youtubeEngineRef.current?.replay();
      } else if (usingNativeAudio && audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      setCurrentTime(0);
      return;
    }
    handleSongEnd();
  };

  useEffect(() => {
    if (seekRequest !== null) {
      if (usingYoutubeEngine) {
        youtubeEngineRef.current?.seekTo(seekRequest);
      } else if (usingNativeAudio && audioRef.current) {
        audioRef.current.currentTime = seekRequest;
        if (isPlaying) {
          audioRef.current.play().catch(() => {});
        }
      }
      clearSeekRequest();
    }
  }, [seekRequest, usingYoutubeEngine, usingNativeAudio, isPlaying, clearSeekRequest]);

  // Native <audio> engine — only active for the placeholder-audio fallback
  // path when YouTube match explicitly resolved to null (never while loading).
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!usingNativeAudio) {
      audio.pause();
      return;
    }

    if (isPlaying) {
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          if (err.name !== 'AbortError') {
            setAudioError('Playback failed.');
            pause();
          }
        });
      }
    } else {
      audio.pause();
    }
  }, [isPlaying, currentSong, pause, usingNativeAudio]);

  useEffect(() => {
    if (!usingNativeAudio) return;
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted, usingNativeAudio]);

  if (!currentSong) return null;

  const getArtistName = (): string => {
    if (!currentSong.artist) return 'Unknown Artist';
    if (typeof currentSong.artist === 'object' && 'name' in currentSong.artist) {
      return currentSong.artist.name;
    }
    return String(currentSong.artist);
  };
  const getArtistId = (): string | null => {
    if (!currentSong?.artist) return null;
    if (typeof currentSong.artist === 'object' && '_id' in currentSong.artist) {
      return (currentSong.artist as { _id: string })._id;
    }
    if (typeof currentSong.artist === 'object' && 'id' in currentSong.artist) {
      return (currentSong.artist as { id: string }).id;
    }
    return typeof currentSong.artist === 'string' ? currentSong.artist : null;
  };

  const handleArtistClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const artistId = getArtistId();
    if (artistId) {
      navigate(`/artists/${artistId}`);
    }
  };

  const handleTimeUpdate = (seconds?: number | React.SyntheticEvent<HTMLAudioElement>) => {
    const cur = typeof seconds === 'number' ? seconds : audioRef.current?.currentTime;
    if (typeof cur === 'number') {
      setCurrentTime(cur);

      // Standard scrobble rule: tracks over 30s, at half way or four minutes.
      if (
        currentSong?._id &&
        hasScrobbledRef.current !== currentSong._id &&
        duration > 30 &&
        cur >= Math.min(duration / 2, 240)
      ) {
        hasScrobbledRef.current = currentSong._id;
        scrobbleApi(currentSong._id, Math.round(cur));
      }

      // Record listening history once the user has actively listened to the song (>= 30s or >= 50%)
      if (
        currentSong?._id &&
        hasRecordedListenRef.current !== currentSong._id &&
        (cur >= 30 || (duration > 0 && cur / duration >= 0.5))
      ) {
        hasRecordedListenRef.current = currentSong._id;
        recordPlaybackApi(currentSong._id, {
          progressPercent: duration > 0 ? Math.round((cur / duration) * 100) : 50,
          completed: false,
        });
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      const audioDuration = audioRef.current.duration;
      if (audioDuration && !isNaN(audioDuration)) {
        setDuration(audioDuration);
      } else if (currentSong.duration) {
        setDuration(currentSong.duration);
      }
    }
    setIsLoadingAudio(false);
  };

  const handleCanPlay = () => setIsLoadingAudio(false);
  const handleWaiting = () => setIsLoadingAudio(true);
  const handlePlaying = () => {
    setIsLoadingAudio(false);
    setAudioError(null);
  };
  const handleError = () => {
    setIsLoadingAudio(false);
    if (usingYoutubeEngine && currentSong?.audioUrl) {
      setYoutubeVideoId(null);
      return;
    }
    setAudioError('Stream unavailable');
    pause();
  };

  const displayTime = isScrubbing && scrubTime !== null ? scrubTime : currentTime;
  const progressPercentage = duration > 0 ? (displayTime / duration) * 100 : 0;

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    if (isScrubbing) {
      setScrubTime(newTime);
    } else {
      seekTo(newTime);
    }
  };

  const handleSeekEnd = (e: React.MouseEvent<HTMLInputElement> | React.TouchEvent<HTMLInputElement>) => {
    const val = scrubTime !== null ? scrubTime : parseFloat((e.target as HTMLInputElement).value);
    seekTo(val);
    setIsScrubbing(false);
    setScrubTime(null);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setVolume(parseFloat(e.target.value));
  };

  const fallbackCover =
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="%23d9a15b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="background:%231b1815;"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';

  const isVideoExpanded = Boolean(isFullPlayerOpen && mediaMode === 'video' && videoSlotRect);

  const renderVideoPortal = () => {
    if (!usingYoutubeEngine || !youtubeVideoId) return null;

    let containerStyle: React.CSSProperties = {
      position: 'fixed',
      transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
    };

    if (isVideoExpanded && videoSlotRect) {
      containerStyle = {
        ...containerStyle,
        top: videoSlotRect.top,
        left: videoSlotRect.left,
        width: videoSlotRect.width,
        height: videoSlotRect.height,
        zIndex: 65,
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        boxShadow: 'var(--shadow-lg)',
        pointerEvents: 'auto',
        opacity: 1,
      };
    } else if (isFullPlayerOpen && mediaMode === 'song') {
      containerStyle = {
        ...containerStyle,
        top: -9999,
        left: -9999,
        width: 320,
        height: 180,
        zIndex: -1,
        opacity: 0,
        pointerEvents: 'none',
      };
    } else if (miniSlotRect) {
      containerStyle = {
        ...containerStyle,
        top: miniSlotRect.top,
        left: miniSlotRect.left,
        width: miniSlotRect.width,
        height: miniSlotRect.height,
        zIndex: 55,
        borderRadius: 'var(--radius-artwork)',
        overflow: 'hidden',
        boxShadow: '0 2px 8px rgba(0,0,0,0.35)',
        pointerEvents: 'auto',
        opacity: 1,
      };
    } else {
      containerStyle = {
        ...containerStyle,
        bottom: 12,
        left: 16,
        width: 44,
        height: 44,
        zIndex: 55,
        borderRadius: 'var(--radius-artwork)',
        overflow: 'hidden',
        pointerEvents: 'auto',
        opacity: 1,
      };
    }

    return createPortal(
      <div
        style={containerStyle}
        className="bg-black flex items-center justify-center group/yt"
        onClick={(e) => {
          if (!isFullPlayerOpen && onExpand) {
            e.stopPropagation();
            onExpand();
          }
        }}
      >
        <YoutubePlayerEngine
          ref={youtubeEngineRef}
          videoId={youtubeVideoId as string}
          isPlaying={isPlaying}
          volume={volume}
          isMuted={isMuted}
          playbackRate={playbackRate}
          onTimeUpdate={handleTimeUpdate}
          onDuration={(seconds) => setDuration(seconds || currentSong.duration || 0)}
          onEnded={onSongEnd}
          onReady={handleCanPlay}
          onError={handleError}
        />
        {!isFullPlayerOpen && (
          <div
            className="absolute inset-0 bg-transparent cursor-pointer"
            title="Expand player"
            aria-label="Expand player"
          />
        )}
      </div>,
      document.body
    );
  };

  return (
    <>
      <div
        className="fixed bottom-0 left-0 right-0 z-[var(--z-player)] bg-surface-1/95 border-t border-border-subtle backdrop-blur-xl px-3 py-2 sm:px-5 sm:py-3 shadow-[0_-4px_24px_rgba(0,0,0,0.5)]"
      >
      {usingNativeAudio && currentSong.audioUrl && (
        <audio
          ref={audioRef}
          src={currentSong.audioUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onCanPlay={handleCanPlay}
          onWaiting={handleWaiting}
          onPlaying={handlePlaying}
          onError={handleError}
          onEnded={onSongEnd}
          preload="metadata"
        />
      )}

      {/* Mobile Thin Top Progress Line */}
      <div className="sm:hidden absolute top-0 left-0 right-0 h-[2.5px] bg-white/10 overflow-hidden">
        <div
          className="h-full bg-accent transition-all duration-150"
          style={{ width: `${Math.min(100, Math.max(0, progressPercentage))}%` }}
        />
      </div>

      {/* Mobile Sleek Layout (<sm) */}
      <div className="sm:hidden flex items-center justify-between gap-2.5 min-w-0">
        <button
          onClick={onExpand}
          className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer text-left"
          aria-label="Expand player"
        >
          <div
            ref={(el) => {
              if (el && window.innerWidth < 640) miniArtworkRef.current = el;
            }}
            id="miniplayer-artwork-slot-mobile"
            className="w-10 h-10 rounded-[var(--radius-artwork)] overflow-hidden bg-surface-2 shrink-0 relative shadow-xs"
          >
            <img
              src={currentSong.coverImage || fallbackCover}
              alt={currentSong.title}
              className="w-full h-full object-cover"
            />
            {isLoadingAudio && (
              <div className="absolute inset-0 bg-surface-0/70 flex items-center justify-center z-10 pointer-events-none">
                <div className="w-3.5 h-3.5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-semibold text-text-primary truncate">{currentSong.title}</h4>
            <p className="text-[11px] text-text-tertiary truncate mt-0.5">
              {getArtistName()}
            </p>
            {audioError && <p className="text-[10px] text-danger truncate font-medium">{audioError}</p>}
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => toggleLikeSong(currentSong)}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isLiked ? 'text-accent' : 'text-text-tertiary hover:text-text-primary'
            }`}
            aria-label={isLiked ? 'Unlike song' : 'Like song'}
            title={isLiked ? 'Unlike song' : 'Like song'}
          >
            <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} strokeWidth={1.75} />
          </button>

          <button
            onClick={togglePlay}
            className="w-9 h-9 rounded-full bg-accent text-text-on-accent flex items-center justify-center shadow-md active:scale-95 transition-transform cursor-pointer"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isLoadingAudio ? (
              <div className="w-3.5 h-3.5 border-2 border-text-on-accent border-t-transparent rounded-full animate-spin" />
            ) : isPlaying ? (
              <Pause size={16} fill="currentColor" strokeWidth={0} />
            ) : (
              <Play size={16} fill="currentColor" strokeWidth={0} className="ml-0.5" />
            )}
          </button>

          <button
            onClick={nextSong}
            disabled={queue.length <= 1 && !isAutoplayEnabled}
            className="w-8 h-8 rounded-full flex items-center justify-center text-text-secondary hover:text-text-primary disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
            aria-label="Next Track"
            title="Next Track"
          >
            <SkipForward size={16} fill="currentColor" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Desktop 3-Column Layout (>=sm) */}
      <div className="hidden sm:flex max-w-7xl mx-auto flex-row items-center justify-between gap-6">
        {/* Metadata */}
        <div className="flex items-center justify-between sm:justify-start gap-3 w-full sm:w-1/4 min-w-0">
          <button
            onClick={onExpand}
            className="flex items-center gap-3 min-w-0 cursor-pointer text-left"
            aria-label="Expand player"
          >
            <div
              ref={miniArtworkRef}
              id="miniplayer-artwork-slot"
              className="w-11 h-11 rounded-[var(--radius-artwork)] overflow-hidden bg-surface-2 shrink-0 relative"
            >
              <img
                src={currentSong.coverImage || fallbackCover}
                alt={currentSong.title}
                className="w-full h-full object-cover"
              />
              {isLoadingAudio && (
                <div className="absolute inset-0 bg-surface-0/70 flex items-center justify-center z-10 pointer-events-none">
                  <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-text-primary truncate">{currentSong.title}</h4>
              <p
                onClick={handleArtistClick}
                className="text-xs text-text-tertiary hover:text-text-primary hover:underline cursor-pointer truncate mt-0.5"
                title={`Go to ${getArtistName()}'s page`}
              >
                {getArtistName()}
              </p>
              {audioError && <p className="text-[10px] text-danger truncate mt-0.5 font-medium">{audioError}</p>}
            </div>
          </button>

          <button
            onClick={() => toggleLikeSong(currentSong)}
            className={`w-7 h-7 rounded-full hover:bg-surface-2 transition-colors cursor-pointer shrink-0 flex items-center justify-center ${
              isLiked ? 'text-accent' : 'text-text-tertiary hover:text-text-primary'
            }`}
            aria-label={isLiked ? 'Unlike song (Shift + =)' : 'Like song (Shift + =)'}
            title={isLiked ? 'Unlike song (Shift + =)' : 'Like song (Shift + =)'}
          >
            <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} strokeWidth={1.75} />
          </button>

          <button
            onClick={(e) => openContextMenu(e, currentSong)}
            className="w-7 h-7 rounded-full hover:bg-surface-2 transition-colors cursor-pointer shrink-0 flex items-center justify-center text-text-tertiary hover:text-text-primary"
            aria-label="More actions"
            title="More actions"
          >
            <MoreHorizontal size={16} strokeWidth={1.75} />
          </button>
        </div>

        {/* Controls & seek */}
        <div className="flex flex-col items-center gap-1.5 w-full sm:w-2/4">
          <div className="flex items-center gap-1 sm:gap-2">
            <IconButton
              size="sm"
              variant={isShuffle ? 'active' : 'default'}
              onClick={toggleShuffle}
              aria-label="Toggle Shuffle (S)"
              title={isShuffle ? 'Shuffle Enabled (S)' : 'Enable Shuffle (S)'}
            >
              <Shuffle strokeWidth={1.75} />
            </IconButton>

            <IconButton
              size="md"
              onClick={previousSong}
              disabled={queue.length <= 1}
              aria-label="Previous Track (K or Shift+P)"
              title="Previous Track (K or Shift+P)"
            >
              <SkipBack strokeWidth={1.75} fill="currentColor" />
            </IconButton>

            <IconButton
              size="lg"
              variant="accent"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause (Space or ;)' : 'Play (Space or ;)'}
              title={isPlaying ? 'Pause (Space or ;)' : 'Play (Space or ;)'}
            >
              {isLoadingAudio ? (
                <div className="w-4 h-4 border-2 border-text-on-accent border-t-transparent rounded-full animate-spin" />
              ) : isPlaying ? (
                <Pause fill="currentColor" strokeWidth={0} />
              ) : (
                <Play fill="currentColor" strokeWidth={0} className="ml-0.5" />
              )}
            </IconButton>

            <IconButton
              size="md"
              onClick={nextSong}
              disabled={queue.length <= 1 && !isAutoplayEnabled}
              aria-label="Next Track (J or Shift+N)"
              title="Next Track (J or Shift+N)"
            >
              <SkipForward strokeWidth={1.75} fill="currentColor" />
            </IconButton>

            <IconButton
              size="sm"
              variant={repeatMode !== 'off' ? 'active' : 'default'}
              onClick={toggleRepeatMode}
              aria-label="Toggle Repeat Mode (R)"
              title={repeatMode === 'one' ? 'Repeat One (R)' : repeatMode === 'all' ? 'Repeat All (R)' : 'Enable Repeat (R)'}
            >
              {repeatMode === 'one' ? <Repeat1 strokeWidth={1.75} /> : <Repeat strokeWidth={1.75} />}
            </IconButton>

            <button
              onClick={toggleAutoplay}
              className={`ml-1 hidden md:flex items-center gap-1.5 h-7 px-2.5 rounded-[var(--radius-pill)] border text-[10px] font-semibold uppercase tracking-wide transition-colors cursor-pointer ${
                isAutoplayEnabled
                  ? 'text-gold border-gold-wash bg-gold-wash'
                  : 'text-text-tertiary border-border-subtle hover:text-text-secondary'
              }`}
              title={isAutoplayEnabled ? `Smart Autoplay: ON (${autoplayQueue.length} buffered)` : 'Smart Autoplay: OFF'}
            >
              <Zap size={12} className={isAutoplayLoading ? 'animate-spin' : ''} />
              {isAutoplayEnabled ? `Autoplay · ${autoplayQueue.length}` : 'Autoplay Off'}
            </button>
          </div>

          <div className="flex items-center gap-2.5 w-full text-2xs text-text-tertiary font-mono tabular-nums">
            <span className="w-9 text-right shrink-0">{formatTime(displayTime)}</span>
            <div className="relative flex-1 flex items-center group">
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.1}
                value={displayTime}
                onMouseDown={() => {
                  setIsScrubbing(true);
                  setScrubTime(displayTime);
                }}
                onTouchStart={() => {
                  setIsScrubbing(true);
                  setScrubTime(displayTime);
                }}
                onChange={handleSeekChange}
                onMouseUp={handleSeekEnd}
                onTouchEnd={handleSeekEnd}
                className="w-full h-1.5 bg-white/20 hover:bg-white/30 rounded-full appearance-none cursor-pointer accent-[var(--accent)] relative z-10 transition-colors"
              />
              <div
                className="absolute left-0 h-1.5 bg-accent rounded-full pointer-events-none"
                style={{ width: `${Math.min(100, Math.max(0, progressPercentage))}%` }}
              />
            </div>
            <span className="w-9 text-left shrink-0">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Queue & volume */}
        <div className="hidden sm:flex items-center justify-end gap-2 w-1/4">
          <PlaybackOptions className="hidden xl:flex" />
          <button
            onClick={toggleQueueOpen}
            className={`relative h-8 px-2.5 rounded-[var(--radius-sm)] border transition-colors flex items-center gap-1.5 cursor-pointer ${
              isQueueOpen ? 'bg-accent-wash text-accent border-accent-wash-strong' : 'text-text-tertiary border-border-subtle hover:text-text-secondary'
            }`}
            title="Toggle Playback Queue (Q)"
            aria-label="Toggle Playback Queue (Q)"
          >
            <ListMusic size={15} strokeWidth={1.75} />
            <span className="text-2xs font-mono">{queue.length}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleMute}
              className="text-text-tertiary hover:text-text-secondary transition-colors cursor-pointer"
              aria-label="Mute / Unmute (M)"
              title="Mute / Unmute (M)"
            >
              {isMuted || volume === 0 ? <VolumeX size={16} className="text-danger" /> : <Volume2 size={16} />}
            </button>
            <div className="relative flex items-center w-20 sm:w-24 group">
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-full h-1.5 bg-white/20 hover:bg-white/30 rounded-full appearance-none cursor-pointer accent-[var(--accent)] relative z-10 transition-colors"
              />
              <div
                className="absolute left-0 h-1.5 bg-accent rounded-full pointer-events-none transition-all"
                style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}
              />
            </div>
          </div>

          {/* Separated from the volume cluster with a divider + extra
              spacing — this stops playback entirely, unlike its neighbors,
              and shouldn't share their visual grouping (a misreach while
              adjusting volume shouldn't land on it). */}
          <button
            onClick={stop}
            className="ml-1 pl-2.5 border-l border-border-subtle text-text-tertiary hover:text-danger p-1.5 transition-colors cursor-pointer"
            aria-label="Close Player"
            title="Close Player"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </div>
    {renderVideoPortal()}
  </>
  );
};

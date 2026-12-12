import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic2, Music2 } from 'lucide-react';
import { fetchSongLyricsApi, type SongLyricsData } from '../services/songService';
import { getActiveLyricIndex, parseLrc } from '../utils/lrcParser';

interface LyricsPanelProps {
  songId: string;
  currentTime: number;
  isActiveTrack: boolean;
  onSeek?: (seconds: number) => void;
  className?: string;
}

export const LyricsPanel: React.FC<LyricsPanelProps> = ({
  songId,
  currentTime,
  isActiveTrack,
  onSeek,
  className = '',
}) => {
  const [lyrics, setLyrics] = useState<SongLyricsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchSongLyricsApi(songId).then((res) => {
      if (cancelled) return;
      if (res.lyrics) {
        setLyrics(res.lyrics);
      } else {
        setLyrics(null);
        setError(res.error || "Lyrics aren't available for this song.");
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [songId]);

  const parsedLines = useMemo(() => {
    if (!lyrics?.syncedLyrics) return [];
    return parseLrc(lyrics.syncedLyrics);
  }, [lyrics?.syncedLyrics]);

  const activeIndex = useMemo(() => {
    if (!isActiveTrack || parsedLines.length === 0) return -1;
    return getActiveLyricIndex(parsedLines, currentTime);
  }, [isActiveTrack, parsedLines, currentTime]);

  useEffect(() => {
    if (!isActiveTrack || activeIndex < 0 || !activeLineRef.current || !containerRef.current) return;
    activeLineRef.current.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [activeIndex, isActiveTrack]);

  if (loading) {
    return (
      <div className={`space-y-3 py-6 px-2 animate-pulse ${className}`}>
        <div className="h-4 bg-surface-2 rounded w-3/4 mx-auto" />
        <div className="h-4 bg-surface-2 rounded w-2/3 mx-auto" />
        <div className="h-4 bg-surface-2 rounded w-4/5 mx-auto" />
        <div className="h-4 bg-surface-2 rounded w-1/2 mx-auto" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex flex-col items-center justify-center text-center py-8 px-4 text-text-tertiary ${className}`}>
        <Mic2 size={24} className="mb-2 opacity-60" />
        <p className="text-xs">{error}</p>
      </div>
    );
  }

  if (lyrics?.instrumental) {
    return (
      <div className={`flex flex-col items-center justify-center text-center py-8 px-4 text-text-tertiary ${className}`}>
        <Music2 size={24} className="mb-2 text-accent opacity-80" />
        <p className="text-sm font-medium text-text-secondary">Instrumental Track</p>
        <p className="text-xs mt-1">No vocals for this track.</p>
      </div>
    );
  }

  if (parsedLines.length > 0) {
    return (
      <div ref={containerRef} className={`overflow-y-auto pr-1 space-y-2.5 ${className}`}>
        {parsedLines.map((line, index) => {
          const isActive = index === activeIndex;
          const isPast = activeIndex >= 0 && index < activeIndex;
          return (
            <button
              key={`${line.time}-${index}`}
              ref={isActive ? activeLineRef : null}
              type="button"
              onClick={() => onSeek?.(line.time)}
              disabled={!onSeek}
              className={`block w-full text-left transition-all duration-200 rounded-[var(--radius-sm)] px-2 py-1 ${
                onSeek ? 'cursor-pointer hover:bg-surface-2/60' : 'cursor-default'
              } ${
                isActive
                  ? 'text-accent font-semibold text-base sm:text-lg scale-[1.01] origin-left'
                  : isPast
                  ? 'text-text-tertiary text-sm opacity-65'
                  : 'text-text-secondary text-sm hover:text-text-primary'
              }`}
            >
              {line.text}
            </button>
          );
        })}
      </div>
    );
  }

  if (lyrics?.plainLyrics) {
    return (
      <div className={`overflow-y-auto pr-1 whitespace-pre-line text-sm leading-relaxed text-text-secondary ${className}`}>
        {lyrics.plainLyrics}
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center justify-center text-center py-8 px-4 text-text-tertiary ${className}`}>
      <Mic2 size={24} className="mb-2 opacity-60" />
      <p className="text-xs">Lyrics aren&apos;t available for this track yet.</p>
    </div>
  );
};

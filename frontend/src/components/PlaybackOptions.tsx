import React, { useEffect, useState } from 'react';
import { Gauge, Moon } from 'lucide-react';
import { PLAYBACK_RATES, usePlayerStore } from '../store/usePlayerStore';
import { useSleepTimerStore } from '../store/useSleepTimerStore';

const SLEEP_MINUTES = [5, 15, 30, 45, 60];

const selectClass =
  'bg-surface-2 border border-border-subtle rounded-[var(--radius-sm)] text-2xs text-text-secondary py-1 px-1 cursor-pointer hover:text-text-primary';

/** Playback-speed and sleep-timer controls, shared by the mini and full players. */
export const PlaybackOptions: React.FC<{ className?: string }> = ({ className = '' }) => {
  const playbackRate = usePlayerStore((state) => state.playbackRate);
  const setPlaybackRate = usePlayerStore((state) => state.setPlaybackRate);
  const { endsAt, endOfTrack, start, cancel } = useSleepTimerStore();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endsAt) return;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(interval);
  }, [endsAt]);

  const minutesLeft = endsAt ? Math.max(1, Math.ceil((endsAt - now) / 60_000)) : null;
  const sleepActive = Boolean(endsAt) || endOfTrack;

  const handleSleepChange = (value: string) => {
    if (value === 'off') cancel();
    else if (value === 'track') start('track');
    else if (value !== 'active') start(Number(value));
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <label className="flex items-center gap-1 text-text-tertiary" title="Playback speed (some videos only allow certain speeds)">
        <Gauge size={14} aria-hidden />
        <span className="sr-only">Playback speed</span>
        <select
          className={selectClass}
          value={playbackRate}
          onChange={(e) => setPlaybackRate(Number(e.target.value))}
        >
          {PLAYBACK_RATES.map((rate) => (
            <option key={rate} value={rate}>
              {rate}×
            </option>
          ))}
        </select>
      </label>

      <label className={`flex items-center gap-1 ${sleepActive ? 'text-gold' : 'text-text-tertiary'}`} title="Sleep timer">
        <Moon size={14} aria-hidden />
        <span className="sr-only">Sleep timer</span>
        <select
          className={selectClass}
          value={endOfTrack ? 'track' : endsAt ? 'active' : 'off'}
          onChange={(e) => handleSleepChange(e.target.value)}
        >
          <option value="off">{sleepActive ? 'Turn off' : 'Off'}</option>
          {minutesLeft !== null && <option value="active">{minutesLeft}m left</option>}
          {SLEEP_MINUTES.map((m) => (
            <option key={m} value={m}>
              {m} min
            </option>
          ))}
          <option value="track">End of track</option>
        </select>
      </label>
    </div>
  );
};

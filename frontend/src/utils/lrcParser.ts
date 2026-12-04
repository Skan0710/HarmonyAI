export interface LyricLine {
  time: number;
  text: string;
}

const TIMESTAMP_REGEX = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

/**
 * Parses LRC-formatted synced lyrics into a time-sorted list of lines.
 * Handles lines with multiple timestamps (e.g. repeated choruses).
 */
export function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];

  for (const rawLine of lrc.split(/\r?\n/)) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    TIMESTAMP_REGEX.lastIndex = 0;

    while ((match = TIMESTAMP_REGEX.exec(rawLine)) !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const fractionRaw = match[3] || '0';
      const fraction =
        fractionRaw.length === 3
          ? parseInt(fractionRaw, 10) / 1000
          : parseInt(fractionRaw, 10) / Math.pow(10, fractionRaw.length);

      timestamps.push(minutes * 60 + seconds + fraction);
    }

    if (timestamps.length === 0) continue;

    const text = rawLine.replace(TIMESTAMP_REGEX, '').trim();
    if (!text) continue;

    for (const time of timestamps) {
      lines.push({ time, text });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

/**
 * Returns the index of the currently active lyric line for `currentTime`
 * (or -1 if playback hasn't reached the first line yet).
 */
export function getActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  if (lines.length === 0) return -1;

  let low = 0;
  let high = lines.length - 1;
  let result = -1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid].time <= currentTime + 0.15) {
      result = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return result;
}

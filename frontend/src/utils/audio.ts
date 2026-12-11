// Older catalog rows carry a stock demo track in audio_url. Playing it under a
// real song's title is worse than saying the song is unavailable.
const PLACEHOLDER_HOST = 'soundhelix.com';

/** The song's own audio file, or undefined if it has none worth playing. */
export const playableAudioUrl = (url: string | null | undefined): string | undefined =>
  url && !url.includes(PLACEHOLDER_HOST) ? url : undefined;

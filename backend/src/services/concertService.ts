import { supabase } from '../config/supabase.js';
import { cached } from '../utils/simpleCache.js';

export interface Concert {
  id: string;
  artist: string;
  name: string;
  date: string | null;
  venue: string | null;
  city: string | null;
  url: string;
}

const API_URL = 'https://app.ticketmaster.com/discovery/v2/events.json';
const MAX_ARTISTS = 10;
const CACHE_MS = 60 * 60 * 1000;

/** Keeps only events that actually list the artist; keyword search is fuzzy. */
export function parseTicketmasterEvents(artist: string, payload: any): Concert[] {
  const wanted = artist.trim().toLowerCase();
  return (payload?._embedded?.events || [])
    .filter((event: any) =>
      (event?._embedded?.attractions || []).some((a: any) => String(a?.name).trim().toLowerCase() === wanted)
    )
    .map((event: any) => {
      const venue = event._embedded?.venues?.[0];
      return {
        id: event.id,
        artist,
        name: event.name,
        date: event.dates?.start?.localDate ?? null,
        venue: venue?.name ?? null,
        city: venue?.city?.name ?? null,
        url: event.url,
      };
    });
}

export class ConcertService {
  static async getConcertsForUser(userId: string, city: string) {
    const apiKey = process.env.TICKETMASTER_API_KEY?.trim();
    if (!apiKey) return { configured: false, artistCount: 0, concerts: [] as Concert[] };

    const { data, error } = await (supabase as any)
      .from('user_favorite_artists')
      .select('artists(name)')
      .eq('user_id', userId)
      .limit(MAX_ARTISTS);
    if (error) throw new Error(`Failed to load favorite artists: ${error.message}`);
    const artists: string[] = (data || []).map((r: any) => r.artists?.name).filter(Boolean);

    const concerts: Concert[] = [];
    // Sequential on purpose: the free tier allows only a few requests per second.
    for (const artist of artists) {
      const found = await cached(`concerts:${artist}:${city.toLowerCase()}`, CACHE_MS, async () => {
        const params = new URLSearchParams({
          apikey: apiKey,
          classificationName: 'music',
          keyword: artist,
          size: '10',
          sort: 'date,asc',
        });
        if (city) params.set('city', city);
        const response = await fetch(`${API_URL}?${params}`, { signal: AbortSignal.timeout(6000) });
        // Throwing keeps failures out of the cache.
        if (!response.ok) throw new Error(`Ticketmaster request failed (${response.status})`);
        return parseTicketmasterEvents(artist, await response.json());
      }).catch((err) => {
        console.warn(`[ConcertService] ${err.message}`);
        return [] as Concert[];
      });
      concerts.push(...found);
    }

    concerts.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
    return { configured: true, artistCount: artists.length, concerts };
  }
}

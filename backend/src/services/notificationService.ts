import { supabase } from '../config/supabase.js';

export interface ReleaseAlbum {
  id: string;
  title: string;
  artistName: string;
  releaseDate: string | null;
  releaseYear: number | null;
  addedAt: string | null;
}

export interface NotificationDraft {
  type: 'new_release';
  title: string;
  body: string;
  link: string;
  dedupe_key: string;
}

const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * A release date within the window is authoritative. The ingestion pipeline
 * usually records only a year, so otherwise require "this year" AND "recently
 * added", which avoids announcing back-catalogue imports as new.
 */
export function isRecentRelease(album: ReleaseAlbum, now: Date): boolean {
  const within = (value: string) => {
    const age = now.getTime() - new Date(value).getTime();
    return age >= 0 && age <= WINDOW_MS;
  };
  if (album.releaseDate) return within(album.releaseDate);
  return album.releaseYear === now.getUTCFullYear() && Boolean(album.addedAt) && within(album.addedAt as string);
}

export function buildReleaseNotifications(albums: ReleaseAlbum[], now = new Date()): NotificationDraft[] {
  return albums
    .filter((album) => isRecentRelease(album, now))
    .map((album) => ({
      type: 'new_release' as const,
      title: `New from ${album.artistName}`,
      body: album.title,
      link: `/albums/${album.id}`,
      dedupe_key: `release:${album.id}`,
    }));
}

/** Tables added after the generated Supabase types. */
const db = supabase as any;

export class NotificationService {
  static async refreshReleaseNotifications(userId: string): Promise<void> {
    const { data: favorites, error } = await db
      .from('user_favorite_artists')
      .select('artist_id')
      .eq('user_id', userId);
    if (error) throw new Error(`Failed to load favorite artists: ${error.message}`);
    const artistIds = (favorites || []).map((f: any) => f.artist_id);
    if (artistIds.length === 0) return;

    const now = new Date();
    const since = new Date(now.getTime() - WINDOW_MS).toISOString();
    const { data: albums, error: albumError } = await db
      .from('albums')
      .select('id, title, release_date, release_year, created_at, artists!albums_artist_id_fkey(name)')
      .in('artist_id', artistIds)
      .or(`release_date.gte.${since},and(release_date.is.null,release_year.eq.${now.getUTCFullYear()},created_at.gte.${since})`)
      .limit(100);
    if (albumError) throw new Error(`Failed to load releases: ${albumError.message}`);

    const drafts = buildReleaseNotifications(
      (albums || []).map((a: any) => ({
        id: a.id,
        title: a.title,
        artistName: a.artists?.name || 'an artist you follow',
        releaseDate: a.release_date,
        releaseYear: a.release_year,
        addedAt: a.created_at,
      })),
      now
    );
    if (drafts.length === 0) return;

    const { error: insertError } = await db
      .from('notifications')
      .upsert(
        drafts.map((d) => ({ ...d, user_id: userId })),
        { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true }
      );
    if (insertError) throw new Error(`Failed to save notifications: ${insertError.message}`);
  }

  static async list(userId: string) {
    await this.refreshReleaseNotifications(userId);
    const [{ data, error }, { data: user }] = await Promise.all([
      db
        .from('notifications')
        .select('id, type, title, body, link, read_at, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50),
      db.from('users').select('release_digest_opt_in').eq('id', userId).maybeSingle(),
    ]);
    if (error) throw new Error(`Failed to load notifications: ${error.message}`);
    return { notifications: data || [], digestEnabled: Boolean(user?.release_digest_opt_in) };
  }

  static async markAllRead(userId: string): Promise<void> {
    const { error } = await db
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('read_at', null);
    if (error) throw new Error(`Failed to update notifications: ${error.message}`);
  }

  static async setDigest(userId: string, enabled: boolean): Promise<void> {
    const { error } = await db.from('users').update({ release_digest_opt_in: enabled }).eq('id', userId);
    if (error) throw new Error(`Failed to update preference: ${error.message}`);
  }
}

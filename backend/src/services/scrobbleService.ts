import crypto from 'node:crypto';
import { supabase } from '../config/supabase.js';

export type ScrobbleProvider = 'listenbrainz' | 'lastfm';

export interface Listen {
  artist: string;
  track: string;
  album?: string;
  listenedAt: number;
}

const LISTENBRAINZ_URL = 'https://api.listenbrainz.org/1';
const LASTFM_URL = 'https://ws.audioscrobbler.com/2.0/';
const TIMEOUT_MS = 6000;

export class ScrobbleError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

const encryptionKey = (): Buffer => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET environment variable is required.');
  return crypto.createHash('sha256').update(`${secret}:integrations`).digest();
};

export const encryptToken = (value: string): string => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
};

export const decryptToken = (value: string): string => {
  const [iv, tag, data] = value.split('.').map((part) => Buffer.from(part, 'base64'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
};

/** Last.fm signature: params sorted by name, concatenated, plus the secret, MD5. */
export const signLastfm = (params: Record<string, string>, secret: string): string =>
  crypto
    .createHash('md5')
    .update(
      Object.keys(params)
        .sort()
        .map((k) => `${k}${params[k]}`)
        .join('') + secret,
      'utf8'
    )
    .digest('hex');

export const listenBrainzPayload = (listen: Listen) => ({
  listen_type: 'single',
  payload: [
    {
      listened_at: listen.listenedAt,
      track_metadata: {
        artist_name: listen.artist,
        track_name: listen.track,
        ...(listen.album ? { release_name: listen.album } : {}),
      },
    },
  ],
});

const lastfmConfig = () => {
  const key = process.env.LASTFM_API_KEY?.trim();
  const secret = process.env.LASTFM_API_SECRET?.trim();
  return key && secret ? { key, secret } : null;
};

const lastfmCall = async (params: Record<string, string>): Promise<any> => {
  const config = lastfmConfig();
  if (!config) throw new ScrobbleError(503, 'Last.fm is not set up on this server');
  const signed = { ...params, api_key: config.key };
  const body = new URLSearchParams({ ...signed, api_sig: signLastfm(signed, config.secret), format: 'json' });
  const response = await fetch(LASTFM_URL, { method: 'POST', body, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const data: any = await response.json().catch(() => null);
  if (!response.ok || !data || data.error) {
    throw new ScrobbleError(502, data?.message || 'Last.fm request failed');
  }
  return data;
};

const db = supabase as any;

export class ScrobbleService {
  static async status(userId: string) {
    const { data, error } = await db.from('user_integrations').select('provider, username').eq('user_id', userId);
    if (error) throw new Error(`Failed to load integrations: ${error.message}`);
    return { connections: data || [], lastfmAvailable: Boolean(lastfmConfig()) };
  }

  private static async save(userId: string, provider: ScrobbleProvider, token: string, username: string) {
    const { error } = await db
      .from('user_integrations')
      .upsert(
        { user_id: userId, provider, token_encrypted: encryptToken(token), username },
        { onConflict: 'user_id,provider' }
      );
    if (error) throw new Error(`Failed to save integration: ${error.message}`);
    return { provider, username };
  }

  static async connectListenBrainz(userId: string, token: string) {
    const response = await fetch(`${LISTENBRAINZ_URL}/validate-token`, {
      headers: { Authorization: `Token ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data: any = await response.json().catch(() => null);
    if (!data?.valid) throw new ScrobbleError(400, 'ListenBrainz rejected that token');
    return this.save(userId, 'listenbrainz', token, data.user_name || '');
  }

  static async startLastfm() {
    const { token } = await lastfmCall({ method: 'auth.getToken' });
    const key = lastfmConfig()!.key;
    return { token, authUrl: `https://www.last.fm/api/auth/?api_key=${key}&token=${encodeURIComponent(token)}` };
  }

  static async completeLastfm(userId: string, token: string) {
    const { session } = await lastfmCall({ method: 'auth.getSession', token });
    return this.save(userId, 'lastfm', session.key, session.name);
  }

  static async disconnect(userId: string, provider: ScrobbleProvider) {
    const { error } = await db.from('user_integrations').delete().eq('user_id', userId).eq('provider', provider);
    if (error) throw new Error(`Failed to disconnect: ${error.message}`);
  }

  /** Best effort: one provider failing never blocks the other, or playback. */
  static async scrobble(userId: string, songId: string, playedSeconds: number): Promise<{ sent: ScrobbleProvider[] }> {
    const { data: connections, error } = await db
      .from('user_integrations')
      .select('provider, token_encrypted')
      .eq('user_id', userId);
    if (error || !connections?.length) return { sent: [] };

    const { data: song } = await db
      .from('songs')
      .select('title, artists!songs_artist_id_fkey(name), albums!songs_album_id_fkey(title)')
      .eq('id', songId)
      .maybeSingle();
    if (!song?.artists?.name) return { sent: [] };

    const listen: Listen = {
      artist: song.artists.name,
      track: song.title,
      album: song.albums?.title,
      listenedAt: Math.floor(Date.now() / 1000 - playedSeconds),
    };

    const sent: ScrobbleProvider[] = [];
    for (const connection of connections) {
      try {
        const token = decryptToken(connection.token_encrypted);
        if (connection.provider === 'listenbrainz') {
          const response = await fetch(`${LISTENBRAINZ_URL}/submit-listens`, {
            method: 'POST',
            headers: { Authorization: `Token ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(listenBrainzPayload(listen)),
            signal: AbortSignal.timeout(TIMEOUT_MS),
          });
          if (!response.ok) throw new Error(`ListenBrainz responded ${response.status}`);
        } else {
          await lastfmCall({
            method: 'track.scrobble',
            sk: token,
            artist: listen.artist,
            track: listen.track,
            timestamp: String(listen.listenedAt),
            ...(listen.album ? { album: listen.album } : {}),
          });
        }
        sent.push(connection.provider);
      } catch (err) {
        console.warn(`[ScrobbleService] ${connection.provider}:`, err instanceof Error ? err.message : err);
      }
    }
    return { sent };
  }
}

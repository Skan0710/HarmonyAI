import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ListMusic } from 'lucide-react';
import type { Playlist, Song } from '../types/music';
import { fetchPlaylistByIdApi } from '../services/playlistService';
import { useAuthStore } from '../store/useAuthStore';
import { Seo } from '../components/Seo';
import { formatTime } from '../utils/formatters';

const artistName = (artist: Song['artist']): string =>
  artist && typeof artist === 'object' ? artist.name : 'Unknown Artist';

/** Read-only, signed-out-friendly view of a public playlist. */
export const SharedPlaylistPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [result, setResult] = useState<{ id: string; playlist: Playlist | null } | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    fetchPlaylistByIdApi(id).then(({ playlist }) => {
      if (!cancelled) setResult({ id, playlist });
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const loading = !result || result.id !== id;
  const playlist = loading ? null : result.playlist;

  return (
    <main className="min-h-screen bg-surface-0 text-text-primary px-5 py-10 pb-32">
      <Seo
        title={playlist ? playlist.name : 'Shared playlist'}
        description={playlist?.description || 'A playlist shared from HarmonyAI.'}
        path={`/shared/playlists/${id}`}
      />
      <div className="max-w-2xl mx-auto">
        <Link to="/" className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
          HarmonyAI
        </Link>

        {loading && <p className="mt-8 text-text-tertiary text-sm">Loading playlist…</p>}

        {!loading && !playlist && (
          <div className="mt-8">
            <h1 className="font-display text-2xl">This playlist isn't available</h1>
            <p className="text-sm text-text-secondary mt-2">It may be private or deleted.</p>
          </div>
        )}

        {playlist && (
          <>
            <div className="mt-8 flex items-center gap-4">
              <div className="w-20 h-20 rounded-[var(--radius-md)] bg-surface-2 overflow-hidden flex items-center justify-center shrink-0">
                {playlist.coverImage ? (
                  <img src={playlist.coverImage} alt="" className="w-full h-full object-cover" />
                ) : (
                  <ListMusic className="text-gold" />
                )}
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-3xl truncate">{playlist.name}</h1>
                <p className="text-xs text-text-tertiary mt-1">
                  {typeof playlist.owner === 'object' ? `By ${playlist.owner.name} · ` : ''}
                  {playlist.songs.length} {playlist.songs.length === 1 ? 'song' : 'songs'}
                </p>
              </div>
            </div>
            {playlist.description && <p className="text-sm text-text-secondary mt-4">{playlist.description}</p>}

            <ol className="mt-6 divide-y divide-border-subtle">
              {playlist.songs.map((song, index) => (
                <li key={song._id} className="flex items-center gap-3 py-2.5">
                  <span className="w-6 text-2xs font-mono text-text-tertiary">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm truncate">{song.title}</p>
                    <p className="text-xs text-text-tertiary truncate">{artistName(song.artist)}</p>
                  </div>
                  <span className="text-2xs font-mono text-text-tertiary">{formatTime(song.duration)}</span>
                </li>
              ))}
            </ol>

            <Link
              to={isAuthenticated ? `/playlists/${playlist._id}` : '/register'}
              className="inline-block mt-8 px-5 py-2.5 rounded-[var(--radius-pill)] bg-accent text-text-on-accent text-sm font-semibold"
            >
              {isAuthenticated ? 'Open and play' : 'Sign up to listen'}
            </Link>
          </>
        )}
      </div>
    </main>
  );
};

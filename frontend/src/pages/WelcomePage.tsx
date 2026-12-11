import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { ImportPlaylistButton } from '../components/ImportPlaylistButton';
import { fetchArtists, fetchGenres } from '../services/songService';
import { usePreferenceStore } from '../store/usePreferenceStore';
import { useAuthStore } from '../store/useAuthStore';
import { toast } from '../store/useToastStore';
import { markWelcomeSeen } from '../utils/onboarding';
import type { Artist, Genre } from '../types/music';

const SUGGESTED_PICKS = 3;

const chipClass = (selected: boolean) =>
  `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--radius-pill)] border text-sm transition-colors cursor-pointer ${
    selected
      ? 'bg-accent-wash border-accent-wash-strong text-text-primary'
      : 'border-border-subtle text-text-secondary hover:bg-surface-2'
  }`;

export const WelcomePage: React.FC = () => {
  const navigate = useNavigate();
  const userId = useAuthStore((state) => state.user?.id);
  const { favoriteArtists, favoriteGenres, addArtist, removeArtist, addGenre, removeGenre } = usePreferenceStore();

  const [genres, setGenres] = useState<Genre[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Shown once: leaving by any route counts.
  useEffect(() => {
    if (userId) markWelcomeSeen(userId);
  }, [userId]);

  useEffect(() => {
    fetchGenres().then((res) => setGenres(res.genres));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      fetchArtists({ search: search.trim() || undefined, limit: 24 }).then((res) => {
        if (cancelled) return;
        setArtists(res.artists);
        setLoading(false);
      });
    }, search ? 300 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  const toggle = async (save: () => Promise<boolean>) => {
    if (!(await save())) toast.error('Could not save that choice. Please try again.');
  };

  const picks = favoriteArtists.length + favoriteGenres.length;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-3xl text-text-primary">What do you listen to?</h1>
        <p className="text-sm text-text-tertiary">
          Pick a few artists or genres so your first recommendations are about you. You can change these later in
          Preferences.
        </p>
      </header>

      <section className="space-y-3" aria-labelledby="welcome-genres">
        <h2 id="welcome-genres" className="text-sm font-semibold text-text-primary">Genres</h2>
        <div className="flex flex-wrap gap-2">
          {genres.map((genre) => {
            const selected = favoriteGenres.some((g) => g._id === genre._id);
            return (
              <button
                key={genre._id}
                type="button"
                aria-pressed={selected}
                className={chipClass(selected)}
                onClick={() => toggle(() => (selected ? removeGenre(genre._id) : addGenre(genre)))}
              >
                {selected && <Check size={14} />}
                {genre.name}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="welcome-artists">
        <h2 id="welcome-artists" className="text-sm font-semibold text-text-primary">Artists</h2>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search for an artist…"
          aria-label="Search for an artist"
          className="w-full bg-surface-2 text-text-primary placeholder-text-tertiary px-4 py-2 rounded-[var(--radius-pill)] text-sm border border-transparent focus:outline-none focus:border-border-strong"
        />
        <div className="flex flex-wrap gap-2">
          {artists.map((artist) => {
            const selected = favoriteArtists.some((a) => a._id === artist._id);
            return (
              <button
                key={artist._id}
                type="button"
                aria-pressed={selected}
                className={chipClass(selected)}
                onClick={() => toggle(() => (selected ? removeArtist(artist._id) : addArtist(artist)))}
              >
                {selected && <Check size={14} />}
                {artist.name}
              </button>
            );
          })}
          {!loading && artists.length === 0 && <p className="text-sm text-text-tertiary">No artists found.</p>}
        </div>
      </section>

      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[var(--radius-md)] border border-border-subtle">
        <div>
          <h2 className="text-sm font-semibold text-text-primary">Already have a playlist?</h2>
          <p className="text-xs text-text-tertiary">Import it from a CSV export of another service.</p>
        </div>
        <ImportPlaylistButton />
      </section>

      <div className="flex items-center justify-end gap-3">
        <span className="text-xs text-text-tertiary" role="status">
          {picks < SUGGESTED_PICKS ? `${picks} picked · ${SUGGESTED_PICKS} or more works best` : `${picks} picked`}
        </span>
        <Button onClick={() => navigate('/home', { replace: true })}>{picks === 0 ? 'Skip for now' : 'Done'}</Button>
      </div>
    </div>
  );
};

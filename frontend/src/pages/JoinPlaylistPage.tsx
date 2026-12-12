import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PageHero } from '../components/PageHero';
import { joinPlaylistApi } from '../services/playlistService';
import { toast } from '../store/useToastStore';

export const JoinPlaylistPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    joinPlaylistApi(token).then(({ playlist, error: err }) => {
      if (cancelled) return;
      if (playlist) {
        toast.success(`You can now add songs to "${playlist.name}"`);
        navigate(`/playlists/${playlist._id}`, { replace: true });
      } else {
        setError(err || "Couldn't join the playlist. Try again.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [token, navigate]);

  return (
    <div className="pb-16">
      <PageHero eyebrow="Playlists" title="Join a playlist" description="Accepting your invite." />
      <div className="px-5 sm:px-8 lg:px-12 pt-8 max-w-md mx-auto space-y-3">
        {error ? (
          <>
            <p className="text-sm text-danger">{error}</p>
            <p className="text-xs text-text-tertiary">Ask the playlist owner for a new link.</p>
            <Link to="/playlists" className="text-sm text-accent hover:underline">
              Go to your playlists
            </Link>
          </>
        ) : (
          <p className="text-sm text-text-tertiary">Joining…</p>
        )}
      </div>
    </div>
  );
};

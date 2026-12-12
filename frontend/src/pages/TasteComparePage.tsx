import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHero } from '../components/PageHero';
import { Button } from '../components/ui/Button';
import { compareTasteApi, createTasteInviteApi, type TasteComparison } from '../services/socialService';
import { toast } from '../store/useToastStore';

const Shared: React.FC<{ label: string; items: string[] }> = ({ label, items }) => (
  <div>
    <h2 className="text-xs font-bold uppercase tracking-wider text-accent mb-1">{label}</h2>
    <p className="text-sm text-text-secondary">{items.length ? items.join(', ') : 'Nothing in common yet'}</p>
  </div>
);

export const TasteComparePage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [pasted, setPasted] = useState('');
  const [result, setResult] = useState<{ token: string; data: TasteComparison | null; error: string | null } | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    compareTasteApi(token).then(({ data, error }) => {
      if (!cancelled) setResult({ token, data, error });
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const current = result?.token === token ? result : null;

  const invite = async () => {
    const { data, error } = await createTasteInviteApi();
    if (!data) {
      toast.error(error || "Couldn't create a link. Try again.");
      return;
    }
    const url = `${window.location.origin}/compare/${data.token}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Invite link copied. It works for 7 days.');
    } catch {
      window.prompt('Send this link to a friend', url);
    }
  };

  const open = (e: React.FormEvent) => {
    e.preventDefault();
    const value = pasted.trim().split('/compare/').pop();
    if (value) navigate(`/compare/${value}`);
  };

  return (
    <div className="pb-16">
      <PageHero eyebrow="Social" title="Compare taste" description="See how much your music overlaps with a friend's." />
      <div className="px-5 sm:px-8 lg:px-12 pt-8 max-w-md mx-auto space-y-5">
        {token && !current && <p className="text-sm text-text-tertiary">Comparing…</p>}
        {current?.error && <p className="text-sm text-danger">{current.error}</p>}
        {current?.data && (
          <section className="rounded-[var(--radius-md)] border border-border-default p-5 space-y-4">
            <p className="text-sm text-text-secondary">You and {current.data.friendName}</p>
            <p className="font-display text-4xl">{current.data.matchPercent}% match</p>
            <Shared label="Shared artists" items={current.data.sharedArtists} />
            <Shared label="Shared genres" items={current.data.sharedGenres} />
            <p className="text-xs text-text-tertiary">{current.data.sharedSongCount} songs in common</p>
          </section>
        )}

        <div className="space-y-2">
          <Button onClick={invite} className="w-full">
            Copy my invite link
          </Button>
          <p className="text-xs text-text-tertiary">
            Anyone signed in with the link can see your name, the match score and the artists and genres you share.
          </p>
        </div>

        <form onSubmit={open} className="flex gap-2">
          <input
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder="Paste a friend's link"
            aria-label="Friend's invite link"
            className="flex-1 bg-surface-2 border border-border-subtle rounded-[var(--radius-sm)] px-3 text-sm"
          />
          <Button type="submit" variant="secondary" disabled={!pasted.trim()}>
            Compare
          </Button>
        </form>
      </div>
    </div>
  );
};

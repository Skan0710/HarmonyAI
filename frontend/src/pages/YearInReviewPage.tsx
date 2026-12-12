import React, { useEffect, useState } from 'react';
import { Share2 } from 'lucide-react';
import { PageHero } from '../components/PageHero';
import { Button } from '../components/ui/Button';
import { fetchYearInReviewApi, type RankedItem, type YearInReview } from '../services/libraryExtrasService';
import { shareOrDownloadCard } from '../utils/shareCard';
import { toast } from '../store/useToastStore';

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const CURRENT_YEAR = new Date().getFullYear();

const Stat: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="bg-surface-1 border border-border-subtle rounded-[var(--radius-md)] p-4">
    <p className="font-display text-2xl text-text-primary">{value}</p>
    <p className="text-2xs uppercase tracking-wider text-text-tertiary mt-1">{label}</p>
  </div>
);

const Ranking: React.FC<{ title: string; items: RankedItem[] }> = ({ title, items }) => (
  <section className="bg-surface-1 border border-border-subtle rounded-[var(--radius-md)] p-4">
    <h2 className="text-xs font-bold uppercase tracking-wider text-accent mb-3">{title}</h2>
    <ol className="space-y-2">
      {items.map((item, index) => (
        <li key={`${item.name}-${index}`} className="flex items-baseline gap-3 text-sm">
          <span className="font-mono text-2xs text-text-tertiary w-4">{index + 1}</span>
          <span className="flex-1 min-w-0 truncate text-text-primary">
            {item.name}
            {item.artist && <span className="text-text-tertiary"> · {item.artist}</span>}
          </span>
          <span className="font-mono text-2xs text-text-tertiary">{item.plays}</span>
        </li>
      ))}
    </ol>
  </section>
);

export const YearInReviewPage: React.FC = () => {
  const [year, setYear] = useState(CURRENT_YEAR);
  const [result, setResult] = useState<{ year: number; data: YearInReview | null; error: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchYearInReviewApi(year).then(({ data, error }) => {
      if (!cancelled) setResult({ year, data, error });
    });
    return () => {
      cancelled = true;
    };
  }, [year]);

  const loading = result?.year !== year;
  const data = loading ? null : result.data;
  const maxMonth = Math.max(1, ...(data?.playsByMonth ?? []));

  const handleShare = async () => {
    if (!data) return;
    try {
      const outcome = await shareOrDownloadCard(
        {
          eyebrow: `My ${data.year} in music`,
          title: `${data.estimatedMinutes.toLocaleString()} minutes`,
          subtitle: `${data.totalPlays} plays · ${data.uniqueArtists} artists`,
          sections: [
            { label: 'Top songs', items: data.topSongs.slice(0, 5).map((s) => s.name) },
            { label: 'Top artists', items: data.topArtists.slice(0, 5).map((a) => a.name) },
          ],
        },
        `harmonyai-${data.year}.png`
      );
      if (outcome === 'downloaded') toast.success('Card downloaded');
    } catch {
      toast.error("Couldn't create the share card. Try again.");
    }
  };

  return (
    <div className="pb-16">
      <PageHero eyebrow="Recap" title={`Your ${year} in music`} description="Built from your listening history.">
        <div className="flex items-center gap-3 mt-4">
          <select
            aria-label="Year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="bg-surface-2 border border-border-subtle rounded-[var(--radius-sm)] text-sm px-2 py-1.5"
          >
            {[CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          {data && data.totalPlays > 0 && (
            <Button variant="secondary" size="sm" onClick={handleShare}>
              <Share2 size={14} />
              Share card
            </Button>
          )}
        </div>
      </PageHero>

      <div className="px-5 sm:px-8 lg:px-12 pt-8 max-w-4xl mx-auto space-y-4">
        {loading && <p className="text-sm text-text-tertiary">Adding up your year…</p>}
        {!loading && result.error && <p className="text-sm text-danger">{result.error}</p>}
        {data && data.totalPlays === 0 && (
          <p className="text-sm text-text-secondary">No listens recorded for {year} yet.</p>
        )}

        {data && data.totalPlays > 0 && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Stat label="Minutes (estimated)" value={data.estimatedMinutes.toLocaleString()} />
              <Stat label="Plays" value={data.totalPlays} />
              <Stat label="Songs" value={data.uniqueSongs} />
              <Stat label="Artists" value={data.uniqueArtists} />
            </div>

            <section className="bg-surface-1 border border-border-subtle rounded-[var(--radius-md)] p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-accent mb-3">Plays by month</h2>
              <div className="flex items-end gap-1.5 h-28">
                {data.playsByMonth.map((plays, month) => (
                  <div key={month} className="flex-1 h-full flex flex-col justify-end items-center gap-1" title={`${plays} plays`}>
                    <div className="w-full rounded-t bg-accent" style={{ height: `${(plays / maxMonth) * 80}%` }} />
                    <span className="text-[10px] text-text-tertiary">{MONTHS[month]}</span>
                  </div>
                ))}
              </div>
              {data.busiestDay && (
                <p className="text-xs text-text-tertiary mt-3">
                  Busiest day: {data.busiestDay.date} with {data.busiestDay.plays} plays.
                </p>
              )}
            </section>

            <div className="grid md:grid-cols-3 gap-4">
              <Ranking title="Top songs" items={data.topSongs} />
              <Ranking title="Top artists" items={data.topArtists} />
              <Ranking title="Top genres" items={data.topGenres} />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

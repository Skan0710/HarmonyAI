import React, { useEffect, useState } from 'react';
import { PageHero } from '../components/PageHero';
import { Button } from '../components/ui/Button';
import { fetchConcertsApi, type Concert } from '../services/alertsService';

const CITY_KEY = 'harmony_concert_city';

export const ConcertsPage: React.FC = () => {
  const [city, setCity] = useState(() => localStorage.getItem(CITY_KEY) || '');
  const [query, setQuery] = useState(city);
  const [result, setResult] = useState<{
    query: string;
    configured: boolean;
    artistCount: number;
    concerts: Concert[];
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchConcertsApi(query).then(({ data, error }) => {
      if (cancelled) return;
      setResult({ query, configured: true, artistCount: 0, concerts: [], ...data, error });
    });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const loading = result?.query !== query;

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem(CITY_KEY, city.trim());
    setQuery(city.trim());
  };

  return (
    <div className="pb-16">
      <PageHero eyebrow="Live" title="Concerts" description="Upcoming shows by your favorite artists." />
      <div className="px-5 sm:px-8 lg:px-12 pt-8 max-w-2xl mx-auto space-y-4">
        <form onSubmit={search} className="flex gap-2">
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City (leave empty for anywhere)"
            aria-label="City"
            className="flex-1 bg-surface-2 border border-border-subtle rounded-[var(--radius-sm)] px-3 text-sm"
          />
          <Button type="submit">Search</Button>
        </form>

        {loading && <p className="text-sm text-text-tertiary">Looking for shows…</p>}
        {!loading && result.error && <p className="text-sm text-danger">{result.error}</p>}
        {!loading && !result.error && !result.configured && (
          <p className="text-sm text-text-secondary">Concert listings aren't set up on this server yet.</p>
        )}
        {!loading && !result.error && result.configured && result.concerts.length === 0 && (
          <p className="text-sm text-text-secondary">
            {result.artistCount === 0 ? 'Add favorite artists in Preferences first.' : 'No upcoming shows found.'}
          </p>
        )}

        {!loading && (
          <ul className="space-y-2">
            {result.concerts.map((c) => (
              <li key={c.id}>
                <a
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-[var(--radius-md)] border border-border-subtle p-4 hover:bg-surface-2"
                >
                  <p className="text-sm font-semibold">{c.name}</p>
                  <p className="text-xs text-text-tertiary mt-0.5">
                    {[c.date, c.venue, c.city].filter(Boolean).join(' · ')}
                  </p>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

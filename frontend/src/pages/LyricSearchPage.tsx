import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHero } from '../components/PageHero';
import { Button } from '../components/ui/Button';
import { apiClient } from '../services/api';
import { extractEnvelopeData } from '../utils/apiHelpers';

interface LyricResult {
  songId: string;
  title: string;
  artist: string;
  snippet: string;
  matchType: 'line' | 'words' | 'meaning';
}

interface LyricResponse {
  semantic: boolean;
  results: LyricResult[];
}

const MATCH_LABEL = { line: 'Exact line', words: 'Similar words', meaning: 'Similar meaning' };

export const LyricSearchPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<LyricResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { data, error: err } = extractEnvelopeData<LyricResponse>(
      await apiClient(`/search/lyrics?q=${encodeURIComponent(query.trim())}`),
      "Couldn't search lyrics. Try again."
    );
    setResponse(data);
    setError(err);
    setLoading(false);
  };

  return (
    <div className="pb-16">
      <PageHero eyebrow="Search" title="Find a song by its words" description="Type a line you half remember." />
      <div className="px-5 sm:px-8 lg:px-12 pt-8 max-w-2xl mx-auto space-y-4">
        <form onSubmit={search} className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={200}
            placeholder="e.g. dancing in the dark"
            aria-label="Lyrics"
            className="flex-1 bg-surface-2 border border-border-subtle rounded-[var(--radius-sm)] px-3 text-sm"
          />
          <Button type="submit" disabled={loading || query.trim().length < 3}>
            {loading ? 'Searching…' : 'Search'}
          </Button>
        </form>

        {error && <p className="text-sm text-danger">{error}</p>}
        {response && response.results.length === 0 && (
          <p className="text-sm text-text-secondary">No songs in the catalog matched those lyrics.</p>
        )}

        <ul className="space-y-2">
          {response?.results.map((result) => (
            <li key={result.songId}>
              <Link
                to={`/songs/${result.songId}`}
                className="block rounded-[var(--radius-md)] border border-border-subtle p-4 hover:bg-surface-2"
              >
                <p className="text-sm font-semibold">
                  {result.title} <span className="text-text-tertiary font-normal">· {result.artist}</span>
                </p>
                {result.snippet && <p className="text-xs text-text-secondary italic mt-1">“{result.snippet}”</p>}
                <p className="text-2xs text-gold mt-1">{MATCH_LABEL[result.matchType]}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

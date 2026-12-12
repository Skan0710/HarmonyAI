import React, { useCallback, useEffect, useState } from 'react';
import { PageHero } from '../components/PageHero';
import { Button } from '../components/ui/Button';
import {
  completeLastfmApi,
  connectListenBrainzApi,
  disconnectIntegrationApi,
  fetchIntegrationsApi,
  startLastfmApi,
  type IntegrationStatus,
} from '../services/socialService';
import { toast } from '../store/useToastStore';

const Connected: React.FC<{ username?: string; onDisconnect: () => void }> = ({ username, onDisconnect }) => (
  <div className="flex items-center justify-between gap-3">
    <p className="text-sm text-success">Connected as {username}</p>
    <Button variant="secondary" size="sm" onClick={onDisconnect}>
      Disconnect
    </Button>
  </div>
);

export const IntegrationsPage: React.FC = () => {
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState('');
  const [lastfm, setLastfm] = useState<{ token: string; authUrl: string } | null>(null);

  const load = useCallback(() => {
    fetchIntegrationsApi().then(({ data, error: err }) => {
      setStatus(data);
      setError(err);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const connected = (provider: string) => status?.connections.find((c) => c.provider === provider);

  const report = (err: string | null, success: string) => {
    if (err) toast.error(err);
    else {
      toast.success(success);
      load();
    }
  };

  const connectListenBrainz = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error: err } = await connectListenBrainzApi(token.trim());
    if (!err) setToken('');
    report(err, 'ListenBrainz connected');
  };

  const beginLastfm = async () => {
    const { data, error: err } = await startLastfmApi();
    if (data) setLastfm(data);
    else toast.error(err || "Couldn't start Last.fm sign-in. Try again.");
  };

  const finishLastfm = async () => {
    if (!lastfm) return;
    const { error: err } = await completeLastfmApi(lastfm.token);
    if (!err) setLastfm(null);
    report(err, 'Last.fm connected');
  };

  const disconnect = async (provider: string) => {
    const { error: err } = await disconnectIntegrationApi(provider);
    report(err, 'Disconnected');
  };

  return (
    <div className="pb-16">
      <PageHero eyebrow="Connections" title="Scrobbling" description="Send what you listen to out to other services." />
      <div className="px-5 sm:px-8 lg:px-12 pt-8 max-w-md mx-auto space-y-4">
        {error && <p className="text-sm text-danger">{error}</p>}
        {status && (
          <>
            <section className="rounded-[var(--radius-md)] border border-border-subtle p-4 space-y-3">
              <h2 className="text-sm font-semibold">ListenBrainz</h2>
              {connected('listenbrainz') ? (
                <Connected username={connected('listenbrainz')?.username} onDisconnect={() => disconnect('listenbrainz')} />
              ) : (
                <form onSubmit={connectListenBrainz} className="space-y-2">
                  <p className="text-xs text-text-tertiary">
                    Paste your user token from{' '}
                    <a href="https://listenbrainz.org/settings/" target="_blank" rel="noopener noreferrer" className="underline">
                      listenbrainz.org/settings
                    </a>
                    .
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      autoComplete="off"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      aria-label="ListenBrainz user token"
                      className="flex-1 bg-surface-2 border border-border-subtle rounded-[var(--radius-sm)] px-3 text-sm"
                    />
                    <Button type="submit" disabled={!token.trim()}>
                      Connect
                    </Button>
                  </div>
                </form>
              )}
            </section>

            <section className="rounded-[var(--radius-md)] border border-border-subtle p-4 space-y-3">
              <h2 className="text-sm font-semibold">Last.fm</h2>
              {connected('lastfm') ? (
                <Connected username={connected('lastfm')?.username} onDisconnect={() => disconnect('lastfm')} />
              ) : !status.lastfmAvailable ? (
                <p className="text-xs text-text-tertiary">Not set up on this server yet.</p>
              ) : lastfm ? (
                <div className="space-y-2">
                  <a href={lastfm.authUrl} target="_blank" rel="noopener noreferrer" className="block text-sm text-accent underline">
                    1. Approve access on Last.fm
                  </a>
                  <Button size="sm" onClick={finishLastfm}>
                    2. I've approved it
                  </Button>
                </div>
              ) : (
                <Button size="sm" onClick={beginLastfm}>
                  Connect
                </Button>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
};

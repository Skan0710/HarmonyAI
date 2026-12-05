import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHero } from '../components/PageHero';
import { Button } from '../components/ui/Button';
import {
  fetchNotificationsApi,
  markNotificationsReadApi,
  setReleaseDigestApi,
  type AppNotification,
} from '../services/alertsService';
import { toast } from '../store/useToastStore';

export const NotificationsPage: React.FC = () => {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [digest, setDigest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchNotificationsApi().then(({ data, error: err }) => {
      if (data) {
        setItems(data.notifications);
        setDigest(data.digestEnabled);
      }
      setError(err);
      setLoading(false);
    });
  }, []);

  const markRead = async () => {
    const { error: err } = await markNotificationsReadApi();
    if (err) toast.error(err);
    else setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() })));
  };

  const toggleDigest = async (enabled: boolean) => {
    const { error: err } = await setReleaseDigestApi(enabled);
    if (err) toast.error(err);
    else setDigest(enabled);
  };

  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div className="pb-16">
      <PageHero eyebrow="Alerts" title="New releases" description="From your favorite artists, over the last 30 days." />
      <div className="px-5 sm:px-8 lg:px-12 pt-8 max-w-2xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
            <input type="checkbox" checked={digest} disabled={loading || Boolean(error)} onChange={(e) => toggleDigest(e.target.checked)} />
            Email me a weekly digest
          </label>
          {unread > 0 && (
            <Button variant="secondary" size="sm" onClick={markRead}>
              Mark all read ({unread})
            </Button>
          )}
        </div>

        {loading && <p className="text-sm text-text-tertiary">Checking for releases…</p>}
        {error && <p className="text-sm text-danger">{error}</p>}
        {!loading && !error && items.length === 0 && (
          <p className="text-sm text-text-secondary">
            Nothing new yet. Add favorite artists in{' '}
            <Link to="/preferences" className="text-accent underline">
              Preferences
            </Link>
            .
          </p>
        )}

        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                to={n.link || '/notifications'}
                className={`block rounded-[var(--radius-md)] border p-4 hover:bg-surface-2 ${
                  n.read_at ? 'border-border-subtle' : 'border-accent/40 bg-accent-wash'
                }`}
              >
                <p className="text-sm font-semibold">{n.title}</p>
                <p className="text-xs text-text-tertiary mt-0.5">{n.body}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

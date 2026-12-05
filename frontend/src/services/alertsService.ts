import { apiClient } from './api';
import { extractEnvelopeData } from '../utils/apiHelpers';

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface Concert {
  id: string;
  artist: string;
  name: string;
  date: string | null;
  venue: string | null;
  city: string | null;
  url: string;
}

export const fetchNotificationsApi = async () =>
  extractEnvelopeData<{ notifications: AppNotification[]; digestEnabled: boolean }>(
    await apiClient('/notifications'),
    'Failed to load notifications'
  );

export const markNotificationsReadApi = async () =>
  extractEnvelopeData<{ ok: boolean }>(
    await apiClient('/notifications/read-all', { method: 'POST' }),
    'Failed to update notifications'
  );

export const setReleaseDigestApi = async (enabled: boolean) =>
  extractEnvelopeData<{ enabled: boolean }>(
    await apiClient('/notifications/digest', { method: 'PUT', body: JSON.stringify({ enabled }) }),
    'Failed to update preference'
  );

export const fetchConcertsApi = async (city: string) =>
  extractEnvelopeData<{ configured: boolean; artistCount: number; concerts: Concert[] }>(
    await apiClient(`/notifications/concerts?city=${encodeURIComponent(city)}`),
    'Failed to load concerts'
  );

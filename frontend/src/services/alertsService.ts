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
    "Couldn't load notifications. Try again."
  );

export const markNotificationsReadApi = async () =>
  extractEnvelopeData<{ ok: boolean }>(
    await apiClient('/notifications/read-all', { method: 'POST' }),
    "Couldn't update notifications. Try again."
  );

export const setReleaseDigestApi = async (enabled: boolean) =>
  extractEnvelopeData<{ enabled: boolean }>(
    await apiClient('/notifications/digest', { method: 'PUT', body: JSON.stringify({ enabled }) }),
    "Couldn't update preference. Try again."
  );

export const fetchConcertsApi = async (city: string) =>
  extractEnvelopeData<{ configured: boolean; artistCount: number; concerts: Concert[] }>(
    await apiClient(`/notifications/concerts?city=${encodeURIComponent(city)}`),
    "Couldn't load concerts. Try again."
  );

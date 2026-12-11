import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { fetchUserPreferencesApi } from '../services/preferenceService';
import { fetchRecentlyPlayedApi } from '../services/historyService';
import { hasSeenWelcome } from '../utils/onboarding';

/** Sends a brand-new account (no favorites, nothing played) to the welcome step once. */
export const OnboardingGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const userId = useAuthStore((state) => state.user?.id);
  const navigate = useNavigate();

  useEffect(() => {
    if (!userId || hasSeenWelcome(userId)) return;
    let cancelled = false;

    Promise.all([fetchUserPreferencesApi(), fetchRecentlyPlayedApi(1)]).then(([preferences, recent]) => {
      // On any error, stay put rather than guess that the account is new.
      if (cancelled || preferences.error || recent.error) return;
      const isNew =
        preferences.favoriteArtists.length === 0 &&
        preferences.favoriteGenres.length === 0 &&
        !recent.songs?.length;
      if (isNew) navigate('/welcome', { replace: true });
    });

    return () => {
      cancelled = true;
    };
  }, [userId, navigate]);

  return <>{children}</>;
};

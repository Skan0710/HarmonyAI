import { Suspense, lazy, useEffect, type ComponentType } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from './components/MainLayout';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminRoute } from './components/AdminRoute';
import { PageLoading } from './components/PageLoading';
import { OnboardingGate } from './components/OnboardingGate';
import { ToastContainer } from './components/ui/Toast';
import { SongContextMenu } from './components/SongContextMenu';
// The pages a first visit lands on stay in the main bundle; the rest load on demand.
import { HomePage } from './pages/HomePage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { NotFoundPage } from './pages/NotFoundPage';

/** Lazy-loads a page that is a named export. */
const lazyPage = <K extends string>(
  load: () => Promise<Record<K, ComponentType>>,
  name: K
) => lazy(() => load().then((module) => ({ default: module[name] })));

const DiscoverPage = lazyPage(() => import('./pages/DiscoverPage'), 'DiscoverPage');
const MusicDnaPage = lazyPage(() => import('./pages/MusicDnaPage'), 'MusicDnaPage');
const MusicTwinPage = lazyPage(() => import('./pages/MusicTwinPage'), 'MusicTwinPage');
const TasteEvolutionPage = lazyPage(() => import('./pages/TasteEvolutionPage'), 'TasteEvolutionPage');
const MusicLibraryPage = lazyPage(() => import('./pages/MusicLibraryPage'), 'MusicLibraryPage');
const SearchPage = lazyPage(() => import('./pages/SearchPage'), 'SearchPage');
const GenresPage = lazyPage(() => import('./pages/GenresPage'), 'GenresPage');
const PlaylistsPage = lazyPage(() => import('./pages/PlaylistsPage'), 'PlaylistsPage');
const PlaylistDetailPage = lazyPage(() => import('./pages/PlaylistDetailPage'), 'PlaylistDetailPage');
const AIPlaylistGeneratorPage = lazyPage(() => import('./pages/AIPlaylistGeneratorPage'), 'AIPlaylistGeneratorPage');
const AssistantPage = lazyPage(() => import('./pages/AssistantPage'), 'AssistantPage');
const PreferencesPage = lazyPage(() => import('./pages/PreferencesPage'), 'PreferencesPage');
const ProfilePage = lazyPage(() => import('./pages/ProfilePage'), 'ProfilePage');
const LikedSongsPage = lazyPage(() => import('./pages/LikedSongsPage'), 'LikedSongsPage');
const HistoryPage = lazyPage(() => import('./pages/HistoryPage'), 'HistoryPage');
const NotificationsPage = lazyPage(() => import('./pages/NotificationsPage'), 'NotificationsPage');
const ConcertsPage = lazyPage(() => import('./pages/ConcertsPage'), 'ConcertsPage');
const LyricSearchPage = lazyPage(() => import('./pages/LyricSearchPage'), 'LyricSearchPage');
const CalendarContextPage = lazyPage(() => import('./pages/CalendarContextPage'), 'CalendarContextPage');
const TasteComparePage = lazyPage(() => import('./pages/TasteComparePage'), 'TasteComparePage');
const JoinPlaylistPage = lazyPage(() => import('./pages/JoinPlaylistPage'), 'JoinPlaylistPage');
const ListenTogetherPage = lazyPage(() => import('./pages/ListenTogetherPage'), 'ListenTogetherPage');
const IntegrationsPage = lazyPage(() => import('./pages/IntegrationsPage'), 'IntegrationsPage');
const YearInReviewPage = lazyPage(() => import('./pages/YearInReviewPage'), 'YearInReviewPage');
const SongDetailPage = lazyPage(() => import('./pages/SongDetailPage'), 'SongDetailPage');
const ArtistDetailPage = lazyPage(() => import('./pages/ArtistDetailPage'), 'ArtistDetailPage');
const AlbumDetailPage = lazyPage(() => import('./pages/AlbumDetailPage'), 'AlbumDetailPage');
const AlbumsPage = lazyPage(() => import('./pages/AlbumsPage'), 'AlbumsPage');
const RecommendationEvaluationDashboardPage = lazyPage(
  () => import('./pages/RecommendationEvaluationDashboardPage'),
  'RecommendationEvaluationDashboardPage'
);
const ForgotPasswordPage = lazyPage(() => import('./pages/ForgotPasswordPage'), 'ForgotPasswordPage');
const PrivacyPolicyPage = lazyPage(() => import('./pages/PrivacyPolicyPage'), 'PrivacyPolicyPage');
const WelcomePage = lazyPage(() => import('./pages/WelcomePage'), 'WelcomePage');
const TermsPage = lazyPage(() => import('./pages/TermsPage'), 'TermsPage');
const ThankYouPage = lazyPage(() => import('./pages/ThankYouPage'), 'ThankYouPage');
const FaqPage = lazyPage(() => import('./pages/FaqPage'), 'FaqPage');
const SharedPlaylistPage = lazyPage(() => import('./pages/SharedPlaylistPage'), 'SharedPlaylistPage');
import { useAuthStore } from './store/useAuthStore';
import { useLikedSongsStore } from './store/useLikedSongsStore';
import { usePreferenceStore } from './store/usePreferenceStore';
import { GoogleAnalytics } from './components/GoogleAnalytics';
import { Analytics } from '@vercel/analytics/react';

import { MiniPlayer } from './components/MiniPlayer';
import { QueueDrawer } from './components/QueueDrawer';
import { FullPlayer } from './components/FullPlayer';
import { CommandPalette } from './components/CommandPalette';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { usePlayerStore } from './store/usePlayerStore';

function App() {
  const { fetchCurrentUser, isAuthenticated, isInitializing } = useAuthStore();
  const hasStoredToken = typeof window !== 'undefined' && !!localStorage.getItem('harmonyai_token');
  const { fetchLikedSongs } = useLikedSongsStore();
  const { fetchPreferences } = usePreferenceStore();
  const isFullPlayerOpen = usePlayerStore((state) => state.isFullPlayerOpen);
  const setFullPlayerOpen = usePlayerStore((state) => state.setFullPlayerOpen);

  useEffect(() => {
    // Extract token if redirected from OAuth provider
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('token');
      if (token) {
        localStorage.setItem('harmonyai_token', token);
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.delete('token');
        window.history.replaceState({}, document.title, newUrl.pathname + (newUrl.search ? newUrl.search : ''));
      }
    }

    fetchCurrentUser();
  }, [fetchCurrentUser]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchLikedSongs();
      fetchPreferences();
    }
  }, [isAuthenticated, fetchLikedSongs, fetchPreferences]);

  return (
    <AppErrorBoundary>
    <BrowserRouter>
      <GoogleAnalytics />
      <Analytics />
      {/* Covers lazy public pages; pages inside MainLayout have their own boundary. */}
      <Suspense fallback={<PageLoading />}>
      <Routes>
        {/* Landing page always opens first; auth is resolved in the background */}
        <Route
          path="/"
          element={
            isAuthenticated ? (
              <Navigate to="/home" replace />
            ) : isInitializing && hasStoredToken ? null : (
              <LandingPage />
            )
          }
        />

        {/* Public Routes */}
        <Route path="/landing" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/thank-you" element={<ThankYouPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/shared/playlists/:id" element={<SharedPlaylistPage />} />

        {/* Protected Routes with Unified Nested Layout */}
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/home" element={<OnboardingGate><HomePage /></OnboardingGate>} />
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/music-dna" element={<MusicDnaPage />} />
            <Route path="/music-twin" element={<MusicTwinPage />} />
            <Route path="/taste-evolution" element={<TasteEvolutionPage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/genres" element={<GenresPage />} />
            <Route path="/playlists" element={<PlaylistsPage />} />
            <Route path="/playlists/:id" element={<PlaylistDetailPage />} />
            <Route path="/playlists/join/:token" element={<JoinPlaylistPage />} />
            <Route path="/ai-playlist" element={<AIPlaylistGeneratorPage />} />
            <Route path="/preferences" element={<PreferencesPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/library" element={<MusicLibraryPage />} />
            <Route path="/liked-songs" element={<LikedSongsPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/concerts" element={<ConcertsPage />} />
            <Route path="/lyrics-search" element={<LyricSearchPage />} />
            <Route path="/calendar-context" element={<CalendarContextPage />} />
            <Route path="/compare" element={<TasteComparePage />} />
            <Route path="/compare/:token" element={<TasteComparePage />} />
            <Route path="/listen-together" element={<ListenTogetherPage />} />
            <Route path="/integrations" element={<IntegrationsPage />} />
            <Route path="/year-in-review" element={<YearInReviewPage />} />
            <Route path="/songs/:id" element={<SongDetailPage />} />
            <Route path="/artists/:id" element={<ArtistDetailPage />} />
            <Route path="/albums" element={<AlbumsPage />} />
            <Route path="/albums/:id" element={<AlbumDetailPage />} />
            {/* Developer Diagnostic Dashboard */}
            <Route element={<AdminRoute />}>
              <Route path="/admin/recommendations" element={<RecommendationEvaluationDashboardPage />} />
            </Route>
          </Route>
        </Route>

        {/* Public catch-all: unauthenticated visitors and crawlers hitting an
            unknown URL should see a real 404, not get redirected to /login. */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
      <MiniPlayer onExpand={() => setFullPlayerOpen(true)} />
      <QueueDrawer />
      <FullPlayer isOpen={isFullPlayerOpen} onClose={() => setFullPlayerOpen(false)} />
      <CommandPalette />
      <KeyboardShortcutsModal />
      <ToastContainer />
      <SongContextMenu />
    </BrowserRouter>
    </AppErrorBoundary>
  );
}

export default App;

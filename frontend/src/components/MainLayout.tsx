import React, { Suspense, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { SectionTabs } from './SectionTabs';
import { AmbientBackground } from './ui/AmbientBackground';
import { PageLoading } from './PageLoading';
import { useLenis } from '../hooks/useLenis';
import { usePlayerStore } from '../store/usePlayerStore';

// A page that renders its own <Seo> overrides the title given here.
const PAGE_TITLES: Record<string, string> = {
  home: 'Home', welcome: 'Welcome', discover: 'Discover', 'music-dna': 'Music DNA', 'music-twin': 'Music Twin',
  'taste-evolution': 'Taste evolution', assistant: 'Assistant', search: 'Search', genres: 'Genres',
  playlists: 'Playlists', 'ai-playlist': 'AI playlist', preferences: 'Preferences', profile: 'Your profile',
  library: 'Music library', 'liked-songs': 'Liked songs', history: 'History', notifications: 'Notifications',
  concerts: 'Concerts', 'lyrics-search': 'Lyric search', 'calendar-context': 'Calendar', compare: 'Compare taste',
  'listen-together': 'Listen together', integrations: 'Integrations', 'year-in-review': 'Year in review',
  songs: 'Song', artists: 'Artist', albums: 'Albums', admin: 'Recommendations',
};

export const MainLayout: React.FC = () => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const section = useLocation().pathname.split('/')[1];
  useLenis(mainRef);
  const hasVideo = usePlayerStore((state) => Boolean(state.youtubeVideoId));

  return (
    <div className="flex flex-col h-screen text-text-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:rounded-[var(--radius-md)] focus:bg-surface-3 focus:px-4 focus:py-2 focus:text-sm focus:text-text-primary"
      >
        Skip to content
      </a>
      <AmbientBackground />
      <Helmet>
        <title>{`${PAGE_TITLES[section] ?? 'Music'} | HarmonyAI`}</title>
      </Helmet>
      <Navbar onMenuClick={() => setMobileNavOpen(true)} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
        <main id="main-content" tabIndex={-1} ref={mainRef} className={`flex-1 overflow-y-auto ${hasVideo ? 'pb-80' : 'pb-28'}`}>
          <div>
            <SectionTabs />
            {/* Pages load on demand; the navbar and sidebar stay put while one downloads. */}
            <Suspense fallback={<PageLoading />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
};

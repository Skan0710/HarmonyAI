import React, { Suspense, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { SectionTabs } from './SectionTabs';
import { AmbientBackground } from './ui/AmbientBackground';
import { PageLoading } from './PageLoading';
import { useLenis } from '../hooks/useLenis';
import { usePlayerStore } from '../store/usePlayerStore';

export const MainLayout: React.FC = () => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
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

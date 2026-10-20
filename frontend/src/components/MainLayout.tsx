import React, { useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { AmbientBackground } from './ui/AmbientBackground';
import { useLenis } from '../hooks/useLenis';

export const MainLayout: React.FC = () => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  useLenis(mainRef);

  return (
    <div className="flex flex-col h-screen text-text-primary">
      <AmbientBackground />
      <Navbar onMenuClick={() => setMobileNavOpen(true)} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
        <main ref={mainRef} className="flex-1 overflow-y-auto pb-28">
          <div>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

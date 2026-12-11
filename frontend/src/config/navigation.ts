import { Home, Compass, Library, Wand2, Fingerprint } from 'lucide-react';

export interface NavTab {
  to: string;
  label: string;
}

export interface NavSection {
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  /** The first tab is where the sidebar link goes. */
  tabs: NavTab[];
}

// Five destinations in the sidebar; everything related sits behind tabs.
export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Home',
    icon: Home,
    tabs: [
      { to: '/home', label: 'For You' },
      { to: '/notifications', label: 'New Releases' },
      { to: '/concerts', label: 'Concerts' },
    ],
  },
  {
    label: 'Discover',
    icon: Compass,
    tabs: [
      { to: '/discover', label: 'Discover' },
      { to: '/search', label: 'Search' },
      { to: '/genres', label: 'Genres' },
      { to: '/lyrics-search', label: 'Lyrics' },
      { to: '/calendar-context', label: 'Calendar Moods' },
    ],
  },
  {
    label: 'Library',
    icon: Library,
    tabs: [
      { to: '/library', label: 'All Music' },
      { to: '/playlists', label: 'Playlists' },
      { to: '/liked-songs', label: 'Liked Songs' },
      { to: '/history', label: 'History' },
    ],
  },
  {
    label: 'Create',
    icon: Wand2,
    tabs: [
      { to: '/ai-playlist', label: 'AI Playlist' },
      { to: '/assistant', label: 'AI Assistant' },
      { to: '/listen-together', label: 'Listen Together' },
    ],
  },
  {
    label: 'Your Sound',
    icon: Fingerprint,
    tabs: [
      { to: '/music-dna', label: 'Music DNA' },
      { to: '/music-twin', label: 'Music Twin' },
      { to: '/taste-evolution', label: 'Taste Evolution' },
      { to: '/year-in-review', label: 'Year in Review' },
      { to: '/compare', label: 'Compare Taste' },
      { to: '/integrations', label: 'Scrobbling' },
    ],
  },
];

export const findSection = (pathname: string): NavSection | undefined =>
  NAV_SECTIONS.find((section) =>
    section.tabs.some((tab) => pathname === tab.to || pathname.startsWith(`${tab.to}/`))
  );

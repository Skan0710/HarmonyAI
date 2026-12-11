import React from 'react';
import { LegalPage, type LegalSection } from '../components/LegalPage';

const SECTIONS: LegalSection[] = [
  {
    heading: 'What we collect',
    body: 'Your name, email address, a hashed password (or the account ID from Google or Discord if you sign in with them) and any profile picture you add. As you use the app we record plays, skips, likes, playlists and favorite artists and genres. If you connect ListenBrainz or Last.fm, we store that connection token encrypted.',
  },
  {
    heading: 'How we use it',
    body: 'To run your account, personalize recommendations, playlists and your Music DNA, and send the emails you need (such as verification codes) or ask for (such as new-release alerts). We do not sell your personal data.',
  },
  {
    heading: 'Services we share data with',
    body: 'Supabase stores our database. Google Gemini receives what you type into the assistant, playlist generator or smart search, along with matching songs and a summary of your taste when needed to answer. Brevo delivers our email and receives your email address. LRCLIB receives song titles and artists to find lyrics. Ticketmaster receives artist names and any city you enter for concert listings. ListenBrainz and Last.fm receive what you play, only if you connect them. Calendar files you open for mood suggestions are read in your browser and are not uploaded.',
  },
  {
    heading: 'YouTube',
    body: 'Music plays through the embedded YouTube player, and we use YouTube API Services to find the video for a song. By playing music you agree to the YouTube Terms of Service. Google may collect information and set cookies through the player, as described in the Google Privacy Policy.',
    links: [
      { label: 'YouTube Terms of Service', href: 'https://www.youtube.com/t/terms' },
      { label: 'Google Privacy Policy', href: 'https://policies.google.com/privacy' },
    ],
  },
  {
    heading: 'Cookies, storage and analytics',
    body: 'We use a secure, HTTP-only session cookie to keep you signed in, and your browser stores some settings locally (such as recent searches). If you sign in with Google or Discord, a sign-in token is also kept in that storage. We use Vercel Analytics, and Google Analytics where enabled, to count visits and see which pages are used. If the app crashes, the error and the page it happened on are sent to our server and may be forwarded to our private alert channel.',
  },
  {
    heading: 'Keeping and deleting your data',
    body: 'Data is kept while your account exists. You can delete your account yourself from your profile page, which removes your account and listening data. Copies may remain in encrypted backups until those expire.',
  },
];

export const PrivacyPolicyPage: React.FC = () => (
  <LegalPage
    title="Privacy"
    accentWord="Policy"
    description="What data HarmonyAI collects, which services it is shared with, and how to delete your account."
    path="/privacy-policy"
    updated="December 2026"
    sections={SECTIONS}
  />
);

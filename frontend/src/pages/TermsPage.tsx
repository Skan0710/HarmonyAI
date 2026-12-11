import React from 'react';
import { LegalPage, type LegalSection } from '../components/LegalPage';

const SECTIONS: LegalSection[] = [
  {
    heading: 'Using HarmonyAI',
    body: 'HarmonyAI is a music discovery service. By creating an account or using it you agree to these terms and to the Privacy Policy. You must be at least 13, or older if your country requires it, and keep your password to yourself.',
  },
  {
    heading: 'Music and other content',
    body: 'Songs play through the embedded YouTube player and remain the property of their owners. Using playback means you also agree to the YouTube Terms of Service. Do not download, record or redistribute content through HarmonyAI.',
    links: [{ label: 'YouTube Terms of Service', href: 'https://www.youtube.com/t/terms' }],
  },
  {
    heading: 'Acceptable use',
    body: 'Do not break the law, harass other people, put offensive material in names or shared playlists, scrape the service, or try to get into accounts or systems that are not yours. We may suspend accounts that do.',
  },
  {
    heading: 'AI features',
    body: 'The assistant, generated playlists, explanations and song descriptors are produced automatically and can be wrong. Do not rely on them for anything important.',
  },
  {
    heading: 'Availability and liability',
    body: 'The service is provided as is, without warranties. Features may change or stop, and we are not liable for losses from using it, to the extent the law allows.',
  },
  {
    heading: 'Ending your account and changes',
    body: 'You can delete your account at any time from your profile page. We may update these terms; continuing to use HarmonyAI after an update means you accept it.',
  },
];

export const TermsPage: React.FC = () => (
  <LegalPage
    title="Terms of"
    accentWord="Service"
    description="The rules for using HarmonyAI."
    path="/terms"
    updated="December 2026"
    sections={SECTIONS}
  />
);

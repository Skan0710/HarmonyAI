import type { CuratedArtist } from './curatedEnglishArtists.js';

export interface FeaturedArtist extends CuratedArtist {
  language: 'English' | 'Hindi' | 'Punjabi';
}

// Fan favourites ingested with their full discography, regardless of language.
export const CURATED_FEATURED_ARTISTS: FeaturedArtist[] = [
  { name: 'Karan Aujla', genre: 'hip-hop', language: 'Punjabi' },
  { name: 'Diljit Dosanjh', genre: 'pop', language: 'Punjabi' },
  { name: 'AP Dhillon', genre: 'hip-hop', language: 'Punjabi' },
  { name: 'Shubh', genre: 'hip-hop', language: 'Punjabi' },
  { name: 'Sidhu Moose Wala', genre: 'hip-hop', language: 'Punjabi' },
  { name: 'Arijit Singh', genre: 'pop', language: 'Hindi' },
  { name: 'Badshah', genre: 'hip-hop', language: 'Hindi' },
  { name: 'Yo Yo Honey Singh', genre: 'hip-hop', language: 'Hindi' },
  { name: 'Guru Randhawa', genre: 'pop', language: 'Punjabi' },
  { name: 'Jass Manak', genre: 'pop', language: 'Punjabi' },
  { name: 'Gippy Grewal', genre: 'pop', language: 'Punjabi' },
  { name: 'Hardy Sandhu', genre: 'pop', language: 'Punjabi' },
  { name: 'Amrit Maan', genre: 'pop', language: 'Punjabi' },
  { name: 'Ammy Virk', genre: 'pop', language: 'Punjabi' },
  { name: 'Sunanda Sharma', genre: 'pop', language: 'Punjabi' },
  { name: 'Kaka', genre: 'pop', language: 'Punjabi' },
  { name: 'Imran Khan', genre: 'pop', language: 'Punjabi' },
  { name: 'Jazzy B', genre: 'pop', language: 'Punjabi' },
  { name: 'Daler Mehndi', genre: 'pop', language: 'Punjabi' },
  { name: 'Millind Gaba', genre: 'pop', language: 'Punjabi' },
];

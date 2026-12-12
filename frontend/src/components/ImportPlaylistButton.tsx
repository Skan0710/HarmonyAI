import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { Button } from './ui/Button';
import { tracksFromCsv } from '../utils/csvTracks';
import { importPlaylistApi } from '../services/libraryExtrasService';
import { toast } from '../store/useToastStore';

const MAX_TRACKS = 200;

export const ImportPlaylistButton: React.FC = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const handleFile = async (file: File) => {
    setBusy(true);
    try {
      const tracks = tracksFromCsv(await file.text());
      if (tracks.length === 0) {
        toast.error('No tracks found. The CSV needs a "Track Name" or "title" column.');
        return;
      }
      if (tracks.length > MAX_TRACKS) toast.info(`Only the first ${MAX_TRACKS} tracks will be imported.`);
      const name = file.name.replace(/\.csv$/i, '').replace(/[_-]+/g, ' ').trim() || 'Imported playlist';
      const { data, error } = await importPlaylistApi(name, tracks.slice(0, MAX_TRACKS));
      if (error || !data) {
        toast.error(error || "Couldn't import that file. Try again.");
      } else if (!data.playlistId) {
        toast.error('None of those tracks are in the HarmonyAI catalog.');
      } else {
        toast.success(`Imported ${data.matchedCount} songs, ${data.unmatched.length} not found.`);
        navigate(`/playlists/${data.playlistId}`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) handleFile(file);
        }}
      />
      <Button variant="secondary" disabled={busy} onClick={() => inputRef.current?.click()} className="self-start sm:self-center shrink-0">
        <Upload size={15} />
        {busy ? 'Importing…' : 'Import CSV'}
      </Button>
    </>
  );
};

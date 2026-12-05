import React, { useState } from 'react';
import { PageHero } from '../components/PageHero';
import { Button } from '../components/ui/Button';
import { useListenRoomStore } from '../store/useListenRoomStore';
import { toast } from '../store/useToastStore';

export const ListenTogetherPage: React.FC = () => {
  const { room, busy, create, join, leave } = useListenRoomStore();
  const [code, setCode] = useState('');

  const copyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      toast.success('Room code copied');
    } catch {
      window.prompt('Room code', room.code);
    }
  };

  return (
    <div className="pb-16">
      <PageHero eyebrow="Social" title="Listen together" description="One person plays, everyone hears the same track." />
      <div className="px-5 sm:px-8 lg:px-12 pt-8 max-w-md mx-auto space-y-4">
        {room ? (
          <>
            <button onClick={copyCode} className="w-full text-center rounded-[var(--radius-md)] border border-border-default p-5 cursor-pointer">
              <span className="block font-mono text-2xl tracking-[0.3em]">{room.code}</span>
              <span className="text-xs text-text-tertiary">Click to copy</span>
            </button>
            <p className="text-sm text-text-secondary">
              {room.isHost
                ? 'You are hosting. Play anything and your listeners follow within a few seconds.'
                : `Following ${room.hostName}. If nothing plays, press play once to allow audio.`}
            </p>
            <p className="text-xs text-text-tertiary">In the room: {room.listeners.join(', ') || 'just you'}</p>
            <Button variant="secondary" onClick={leave}>
              {room.isHost ? 'End room' : 'Leave room'}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={create} disabled={busy} className="w-full">
              Start a room
            </Button>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.trim()) join(code);
              }}
            >
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Room code"
                aria-label="Room code"
                maxLength={8}
                className="flex-1 bg-surface-2 border border-border-subtle rounded-[var(--radius-sm)] px-3 font-mono"
              />
              <Button type="submit" variant="secondary" disabled={busy || !code.trim()}>
                Join
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

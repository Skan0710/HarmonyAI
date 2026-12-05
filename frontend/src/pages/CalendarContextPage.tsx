import React, { useState } from 'react';
import { PageHero } from '../components/PageHero';
import { Button } from '../components/ui/Button';
import { parseIcs, suggestContext, type CalendarEvent } from '../utils/calendarContext';
import { usePlayerStore } from '../store/usePlayerStore';
import { toast } from '../store/useToastStore';

export const CalendarContextPage: React.FC = () => {
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [now, setNow] = useState(() => new Date());
  const currentContext = usePlayerStore((state) => state.currentListeningContext);
  const setListeningContext = usePlayerStore((state) => state.setListeningContext);

  const suggestion = events ? suggestContext(events, now) : null;

  const load = async (file: File) => {
    const parsed = parseIcs(await file.text());
    if (parsed.length === 0) toast.error('No timed events found in that file');
    setNow(new Date());
    setEvents(parsed);
  };

  return (
    <div className="pb-16">
      <PageHero
        eyebrow="Context"
        title="Match your calendar"
        description="Get a listening mode suggestion from what's coming up in the next 12 hours."
      />
      <div className="px-5 sm:px-8 lg:px-12 pt-8 max-w-md mx-auto space-y-4">
        <label className="block rounded-[var(--radius-md)] border border-dashed border-border-default p-5 text-sm text-text-secondary cursor-pointer hover:bg-surface-2">
          Choose a calendar file (.ics)
          <input
            type="file"
            accept=".ics,text/calendar"
            className="block mt-3 text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) load(file);
            }}
          />
        </label>
        <p className="text-xs text-text-tertiary">
          The file is read in your browser and never uploaded. Repeating and all-day events are skipped.
        </p>

        {events && !suggestion && (
          <p className="text-sm text-text-secondary">Nothing in the next 12 hours suggests a listening mode.</p>
        )}

        {suggestion && (
          <section className="rounded-[var(--radius-md)] border border-border-default p-5 space-y-3">
            <p className="text-sm font-semibold">{suggestion.event.summary}</p>
            <p className="text-xs text-text-tertiary">{suggestion.event.start.toLocaleString()}</p>
            {currentContext === suggestion.contextId ? (
              <p className="text-sm text-success">{suggestion.label} mode is on.</p>
            ) : (
              <Button onClick={() => setListeningContext(suggestion.contextId)}>
                Use {suggestion.label} mode
              </Button>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

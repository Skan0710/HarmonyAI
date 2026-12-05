export interface CalendarEvent {
  summary: string;
  start: Date;
  end: Date;
}

export interface ContextSuggestion {
  contextId: 'study' | 'focus' | 'work' | 'workout' | 'commute' | 'party' | 'sleep' | 'relaxation';
  label: string;
  event: CalendarEvent;
}

const DEFAULT_LENGTH_MS = 60 * 60 * 1000;
const LOOKAHEAD_MS = 12 * 60 * 60 * 1000;

// Order matters: "exam deadline meeting" should read as studying.
const RULES: { contextId: ContextSuggestion['contextId']; label: string; pattern: RegExp }[] = [
  { contextId: 'study', label: 'Study', pattern: /\b(exam|test|quiz|study|revision|lecture|class|viva|assignment)\b/i },
  { contextId: 'focus', label: 'Focus', pattern: /\b(deadline|submission|due|focus|writing)\b/i },
  { contextId: 'workout', label: 'Workout', pattern: /\b(gym|workout|run|running|yoga|training|match)\b/i },
  { contextId: 'commute', label: 'Commute', pattern: /\b(commute|flight|train|bus|drive|travel)\b/i },
  { contextId: 'party', label: 'Party', pattern: /\b(party|birthday|celebration|wedding)\b/i },
  { contextId: 'sleep', label: 'Sleep', pattern: /\b(sleep|bedtime|nap)\b/i },
  { contextId: 'relaxation', label: 'Relaxation', pattern: /\b(relax|break|spa|meditation|holiday)\b/i },
  { contextId: 'work', label: 'Work', pattern: /\b(meeting|standup|work|shift|interview|call)\b/i },
];

/** Handles UTC ("Z") and local times; named time zones are treated as local. */
const parseIcsDate = (value: string): Date | null => {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(value);
  if (!match) return null; // all-day events say nothing about the current moment
  const [, y, mo, d, h, mi, s, utc] = match;
  const parts = [Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)] as const;
  return utc ? new Date(Date.UTC(...parts)) : new Date(...parts);
};

/** Reads one-off events from an .ics file. Recurrence rules are not expanded. */
export const parseIcs = (text: string): CalendarEvent[] => {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const events: CalendarEvent[] = [];
  let current: Partial<CalendarEvent> | null = null;
  let depth = 0; // nested blocks such as VALARM have their own SUMMARY

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      current = {};
      depth = 0;
      continue;
    }
    if (!current) continue;
    if (line === 'END:VEVENT') {
      if (current.start) {
        events.push({
          summary: current.summary || 'Untitled event',
          start: current.start,
          end: current.end || new Date(current.start.getTime() + DEFAULT_LENGTH_MS),
        });
      }
      current = null;
      continue;
    }
    if (line.startsWith('BEGIN:')) depth++;
    else if (line.startsWith('END:')) depth--;
    if (depth > 0) continue;

    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const name = line.slice(0, colon).split(';')[0];
    const value = line.slice(colon + 1);
    if (name === 'SUMMARY') current.summary = value.replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ');
    if (name === 'DTSTART') current.start = parseIcsDate(value) ?? undefined;
    if (name === 'DTEND') current.end = parseIcsDate(value) ?? undefined;
  }

  return events;
};

/** The soonest ongoing or upcoming event (next 12 hours) that maps to a listening context. */
export const suggestContext = (events: CalendarEvent[], now = new Date()): ContextSuggestion | null => {
  const relevant = events
    .filter((e) => e.end > now && e.start.getTime() - now.getTime() <= LOOKAHEAD_MS)
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  for (const event of relevant) {
    const rule = RULES.find((r) => r.pattern.test(event.summary));
    if (rule) return { contextId: rule.contextId, label: rule.label, event };
  }
  return null;
};

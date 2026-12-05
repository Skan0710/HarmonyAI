export interface CsvTrack {
  title: string;
  artist?: string;
}

/** Minimal RFC 4180 parser: quoted fields, escaped quotes, CRLF or LF. */
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') field += char;
  }
  if (field || row.length) rows.push([...row, field]);

  return rows.filter((r) => r.some((f) => f.trim()));
};

const TITLE_HEADERS = ['track name', 'title', 'song', 'track', 'name'];
const ARTIST_HEADERS = ['artist name(s)', 'artist name', 'artist', 'artists'];

/** Understands Exportify exports and any CSV with title/artist headers. */
export const tracksFromCsv = (text: string): CsvTrack[] => {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ''));
  if (!header) return [];
  const names = header.map((h) => h.trim().toLowerCase());
  const find = (options: string[]) => options.map((o) => names.indexOf(o)).find((i) => i >= 0) ?? -1;
  const titleIndex = find(TITLE_HEADERS);
  const artistIndex = find(ARTIST_HEADERS);
  if (titleIndex < 0) return [];

  return rows
    .map((r) => ({
      title: (r[titleIndex] || '').trim(),
      artist: artistIndex >= 0 ? (r[artistIndex] || '').trim() : undefined,
    }))
    .filter((t) => t.title);
};

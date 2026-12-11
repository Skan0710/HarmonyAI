/**
 * Per-song audio feature estimates from Gemini.
 *
 * Catalog imports only know a song's genre, so every song in a genre got the
 * same numbers and mood-based features could not tell them apart. These are
 * model estimates from the title and artist, not measurements of the audio;
 * songs the model does not recognise keep their genre defaults.
 */

export const MOODS = ['happy', 'calm', 'energetic', 'sad', 'focused', 'romantic', 'relaxed'] as const;

const UNIT_FIELDS = ['energy', 'valence', 'danceability', 'acousticness', 'instrumentalness'] as const;

export interface SongToEstimate {
  title: string;
  artist: string;
}

export interface FeatureEstimate {
  audioFeatures: Record<(typeof UNIT_FIELDS)[number] | 'bpm', number>;
  mood: string;
}

export const buildEstimationPrompt = (songs: SongToEstimate[]): string =>
  `Estimate the audio characteristics of these recorded songs.
Return only a JSON array with one object per song:
{"i": number, "known": boolean, "bpm": number, "energy": 0-1, "valence": 0-1, "danceability": 0-1,
 "acousticness": 0-1, "instrumentalness": 0-1, "mood": one of ${MOODS.join(', ')}}
Set "known" to false, and omit the other fields, for any song you do not actually recognise. Do not guess.

Songs:
${songs.map((s, i) => `${i}. ${JSON.stringify(s.title)} by ${JSON.stringify(s.artist)}`).join('\n')}`;

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

/**
 * One entry per input song, null where the model did not know it or returned
 * unusable values. Throws if the reply is not a JSON array at all.
 */
export const parseEstimates = (reply: string, count: number): Array<FeatureEstimate | null> => {
  const json = reply.match(/\[[\s\S]*\]/)?.[0];
  if (!json) throw new Error('The model reply contained no JSON array');
  const rows: any[] = JSON.parse(json);

  const estimates: Array<FeatureEstimate | null> = Array.from({ length: count }, () => null);
  for (const row of rows) {
    if (!row || !inRange(row.i, 0, count - 1) || !Number.isInteger(row.i) || row.known !== true) continue;
    const mood = String(row.mood ?? '').toLowerCase();
    if (!MOODS.includes(mood as any)) continue;
    if (!inRange(row.bpm, 40, 220) || !UNIT_FIELDS.every((f) => inRange(row[f], 0, 1))) continue;
    estimates[row.i] = {
      audioFeatures: {
        bpm: Math.round(row.bpm),
        ...(Object.fromEntries(UNIT_FIELDS.map((f) => [f, row[f]])) as any),
      },
      mood,
    };
  }
  return estimates;
};

export const requestEstimates = async (songs: SongToEstimate[]): Promise<Array<FeatureEstimate | null>> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set.');
  const model = process.env.LLM_MODEL || 'gemini-2.5-flash';

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildEstimationPrompt(songs) }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json' },
      }),
      signal: AbortSignal.timeout(90_000),
    }
  );
  if (!response.ok) throw new Error(`Gemini request failed (${response.status})`);

  const data: any = await response.json();
  return parseEstimates(data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '', songs.length);
};

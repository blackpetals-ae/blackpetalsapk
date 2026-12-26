// Readers for settings that come from outside the app. Each returns the fallback
// when the saved value has the wrong shape, so a bad save can never crash a screen.

export type Json = Record<string, unknown>;

export const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});

export const str = (v: unknown, fallback = '', max = 300): string =>
  typeof v === 'string' ? v.trim().slice(0, max) : fallback;

/** Like `str`, but an empty value also gives the fallback. */
export const text = (v: unknown, fallback: string, max?: number): string => str(v, '', max) || fallback;

export const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

export const int = (v: unknown, fallback: number, min: number, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

export const color = (v: unknown, fallback: string): string =>
  typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;

/** Only https addresses are opened or shown. */
export const https = (v: unknown, fallback = ''): string => {
  const s = str(v, '', 2000);
  return /^https:\/\/\S+$/i.test(s) ? s : s === '' && v !== undefined ? '' : fallback;
};

export const day = (v: unknown): string => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

export const strings = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.map(x => str(x)).filter(Boolean))] : [];

/** Reads each entry of a list; a value that isn't a list gives the fallback. */
export function list<T>(v: unknown, fallback: T[], read: (item: Json, index: number) => T | null): T[] {
  if (!Array.isArray(v)) return fallback;
  return v.map((x, i) => read(obj(x), i)).filter((x): x is T => x !== null);
}

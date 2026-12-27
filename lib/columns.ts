// Grids of collections with 2 to 6 in a row, chosen in the App Studio. Must match the
// Studio's src/shared/columns.js, which draws the same grids in its previews.

import { int } from './parse';

export const readColumns = (v: unknown, fallback: number): number => int(v, fallback, 2, 6);

/** From this many columns a name no longer fits on the picture, so it goes under it. */
const NAME_BELOW_FROM = 4;
const NAME_SIZE: Record<number, number> = { 3: 13, 4: 12, 5: 11, 6: 10 };
const MIN_NAME_SIZE = 6.5;
/** Width of a wide-ish bold letter, as a share of the font size. */
const LETTER = 0.67;

/** Measurements of a grid that is `total` wide. `gap` is the one used for 2 and 3 columns. */
export function gridOf(total: number, columns: number, gap: number) {
  const nameBelow = columns >= NAME_BELOW_FROM;
  const space = nameBelow ? (gap * 2) / 3 : gap;
  return {
    columns,
    gap: space,
    // One less, so rounding never pushes the last tile to the next row.
    width: (total - space * (columns - 1)) / columns - 1,
    nameBelow,
    // How far a name under its picture may reach into the gap on each side.
    nameReach: nameBelow ? space / 2 - 1 : 0,
  };
}
export type Grid = ReturnType<typeof gridOf>;

/** Small enough for the longest word to stay whole. One that still can't fit gets a single line, to end in "…" and not break in two. */
export function fitName(name: string, room: number, columns: number, lines: number, scale = (n: number) => n) {
  const longest = Math.max(1, ...name.split(/\s+/).map(word => word.length));
  const fontSize = Math.max(MIN_NAME_SIZE, Math.min(scale(NAME_SIZE[columns]), room / (longest * LETTER)));
  return { fontSize, numberOfLines: fontSize * longest * LETTER > room + 0.01 ? 1 : lines };
}

/** Corners made for a big tile would turn a small one into a pill. */
export const cornerOf = (radius: number, width: number): number => Math.min(radius, width / 4);

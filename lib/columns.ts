// Grids of collections (2 to 6 in a row), products (1 to 6) and add-ons (2 to 6), chosen in the App Studio. Must match the
// Studio's src/shared/columns.js, which draws the same grids in its previews.

import { int } from './parse';

export const readColumns = (v: unknown, fallback: number): number => int(v, fallback, 2, 6);

export const readProductColumns = (v: unknown): number => int(v, 2, 1, 6);
/** With more than this in a row, the heart and + buttons don't fit on the picture. */
export const PRODUCT_BUTTONS_UNTIL = 4;
export const PRODUCT_PRICE_SIZE: Record<number, number> = { 1: 14, 2: 13, 3: 12, 4: 11, 5: 9.5, 6: 8 };

/** Add-ons side by side before the customer has to scroll. */
export const readAddOnColumns = (v: unknown): number => int(v, 4, 2, 6);
const ADD_ON_SIZE: Record<number, { name: number; price: number }> = {
  2: { name: 13, price: 12.5 },
  3: { name: 12, price: 11.5 },
  4: { name: 10.5, price: 10 },
  5: { name: 9.5, price: 9 },
  6: { name: 8.5, price: 7.5 },
};

/** From this many columns a name no longer fits on the picture, so it goes under it. */
const NAME_BELOW_FROM = 4;
const NAME_SIZE: Record<number, number> = { 1: 16, 2: 14, 3: 13, 4: 12, 5: 11, 6: 10 };
const MIN_NAME_SIZE = 6.5;
/** Width of a wide-ish bold letter, as a share of the font size. */
const LETTER = 0.67;

/** Measurements of a grid that is `total` wide. `gap` is the one used for 2 and 3 columns. */
export function gridOf(total: number, columns: number, gap: number, nameBelowFrom = NAME_BELOW_FROM) {
  const nameBelow = columns >= nameBelowFrom;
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

/** A grid of products. Their names and prices are always under the pictures, which stay uncovered. */
export const productGridOf = (total: number, columns: number, gap: number): Grid => gridOf(total, columns, gap, 1);

/** Size of the heart and + buttons on a product's picture, and their distance from its edges. */
export const productButtonOf = (width: number) => ({ round: Math.min(40, width / 4), inset: Math.min(12, width / 16) });

/** Small enough for the longest word to stay whole. One that still can't fit gets a single line, to end in "…" and not break in two. */
export function fitName(name: string, room: number, columns: number, lines: number, scale = (n: number) => n) {
  return fitText(name, room, scale(NAME_SIZE[columns]), lines);
}

function fitText(name: string, room: number, size: number, lines: number) {
  const longest = Math.max(1, ...name.split(/\s+/).map(word => word.length));
  const fontSize = Math.max(MIN_NAME_SIZE, Math.min(size, room / (longest * LETTER)));
  return { fontSize, numberOfLines: fontSize * longest * LETTER > room + 0.01 ? 1 : lines };
}

/** Corners made for a big tile would turn a small one into a pill. */
export const cornerOf = (radius: number, width: number): number => Math.min(radius, width / 4);

/** "AED 150.00" has to stay on one line. */
const PRICE_LETTERS = 10;
const PRICE_LETTER = 0.6;

/** Measurements of a row of add-ons that shows `columns` of them before the customer has to scroll. `border` is the card's. */
export function addOnsOf(row: number, columns: number, border: number, scale: (n: number) => number) {
  const small = columns >= 5;
  const gap = small ? 5 : 8;
  const padding = small ? 2 : 4;
  const width = (row - gap * (columns - 1)) / columns;
  const room = width - (padding + border) * 2;
  return {
    gap,
    card: { width, paddingHorizontal: padding },
    price: { fontSize: Math.min(scale(ADD_ON_SIZE[columns].price), room / (PRICE_LETTERS * PRICE_LETTER)) },
    fitName: (name: string) => fitText(name, room, scale(ADD_ON_SIZE[columns].name), 2),
  };
}

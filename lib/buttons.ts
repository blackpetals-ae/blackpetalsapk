// How the main buttons look, set in the App Studio under "Buttons". Must match the
// Studio's src/shared/buttons.js. The defaults are the app's standard look.

import { Platform } from 'react-native';
import { bool, color, int, obj } from './parse';

export type ButtonShape = 'round' | 'rounded' | 'square';
export type ButtonLook = {
  /** Percent of the standard size. */
  size: number;
  /** Empty means the app's red. */
  color: string;
  shape: ButtonShape;
  /** Whether the word shows next to the icon. Only the list's filter button has this choice. */
  label: boolean;
};

/** The largest size each button can have and still fit its place on a small phone. */
export const MAX_SIZE = {
  homeFilter: 130,
  listFilter: 130,
  header: 115,
  custom: 120,
  quickAdd: 130,
  photo: 130,
  buy: 120,
  checkout: 115,
};
export const MIN_SIZE = 70;

export type ButtonKey = keyof typeof MAX_SIZE;
export type ButtonLooks = Record<ButtonKey, ButtonLook>;

const STANDARD: ButtonLook = { size: 100, color: '', shape: 'round', label: true };
const KEYS = Object.keys(MAX_SIZE) as ButtonKey[];
const SHAPES: unknown[] = ['round', 'rounded', 'square'];

export function parseButtons(saved: unknown): ButtonLooks {
  const all = obj(saved);
  return Object.fromEntries(
    KEYS.map(key => {
      const b = obj(all[key]);
      return [
        key,
        {
          size: int(b.size, STANDARD.size, MIN_SIZE, MAX_SIZE[key]),
          color: color(b.color, STANDARD.color),
          shape: SHAPES.includes(b.shape) ? (b.shape as ButtonShape) : STANDARD.shape,
          label: bool(b.label, STANDARD.label),
        },
      ];
    }),
  ) as ButtonLooks;
}

const RED = '#d60407';
const MIN_TOUCH = 44;

function brightness(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** White, or near-black on a color too light for white. */
export const readableOn = (hex: string) => (brightness(hex) > 0.4 ? '#1c0d15' : '#FFFFFF');

/** Under 3:1 against white, words and icons are hard to see. */
export const tooLightOnWhite = (hex: string) => 1.05 / (brightness(hex) + 0.05) < 3;

/** Turns a look into the numbers and colors a screen draws the button with. */
export function drawButton(look: ButtonLook) {
  const px = (size: number) => (size * look.size) / 100;
  const fill = look.color || RED;
  return {
    /** A standard measurement at the chosen size. */
    px,
    /** Corners for a button whose fully round corner is `round`. */
    radius: (round: number) => (look.shape === 'round' ? px(round) : look.shape === 'rounded' ? px(round * 0.45) : 0),
    /** Extra touch area, so a small button of this height is still easy to tap. */
    touch: (height: number) => Math.max(0, (MIN_TOUCH - px(height)) / 2),
    fill,
    /** The glow under the button. Android keeps its own gray shadow. */
    shadow: Platform.OS === 'ios' ? { shadowColor: fill } : undefined,
    /** For icons and words on top of `fill`. */
    ink: readableOn(fill),
    standardColor: !look.color,
    label: look.label,
  };
}

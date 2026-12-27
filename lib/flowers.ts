// Which flowers a product has. The store has no field for it, so they are read from the
// product's name and description, which list what is in each bouquet.

import type { ShopifyProduct } from './shopify';

/** Greenery and fillers are left out: nobody shops by them. "Rose gold" and "peace lily" aren't cut flowers. */
export const FLOWERS: { name: string; match: RegExp }[] = [
  { name: 'Roses', match: /\broses?\b(?![\s-]*g(?:ol|lo)d)/i },
  { name: 'Hydrangeas', match: /\bhydrangeas?\b/i },
  { name: 'Lilies', match: /(?<!peace )\b(?:lily|lilies)\b/i },
  { name: 'Tulips', match: /\btulips?\b/i },
  { name: 'Sunflowers', match: /\bsunflowers?\b/i },
  { name: 'Orchids', match: /\borchids?\b/i },
  { name: 'Peonies', match: /\b(?:peony|peonies)\b/i },
  { name: 'Carnations', match: /\bcarnations?\b/i },
  { name: 'Chrysanthemums', match: /\bchrysanthemums?\b/i },
  { name: 'Matthiola', match: /\bmatthiolas?\b/i },
  { name: 'Eustoma', match: /\b(?:eustomas?|lisianthus)\b/i },
  { name: 'Alstroemeria', match: /\balstroemerias?\b/i },
];

// The list asks for these again each time it is drawn.
const known = new WeakMap<ShopifyProduct, string[]>();

export function flowersOf(p: ShopifyProduct): string[] {
  let flowers = known.get(p);
  if (!flowers) {
    const text = `${p.name} ${p.description}`;
    flowers = FLOWERS.filter(f => f.match.test(text)).map(f => f.name);
    known.set(p, flowers);
  }
  return flowers;
}

/** What these products can be filtered by, most common first. What is already chosen stays, so it can be undone. */
export function choicesIn(products: ShopifyProduct[], valuesOf: (p: ShopifyProduct) => string[], chosen: string[]): string[] {
  const counts = new Map<string, number>();
  products.forEach(p => valuesOf(p).forEach(v => counts.set(v, (counts.get(v) ?? 0) + 1)));
  chosen.forEach(v => counts.set(v, counts.get(v) ?? 0));
  return [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!);
}

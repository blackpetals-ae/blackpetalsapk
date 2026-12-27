// Searching, filtering and sorting the product list.

import { flowersOf } from './flowers';
import type { ShopifyProduct } from './shopify';

export type Sort = 'featured' | 'low' | 'high' | 'name';
/** A product passes with any of the chosen flowers and any of the chosen colours. None chosen means all pass. */
export type Filters = { sort: Sort; price: string; flowers: string[]; colors: string[]; inStock: boolean };

export const NO_FILTERS: Filters = { sort: 'featured', price: 'any', flowers: [], colors: [], inStock: false };

export const SORTS: { id: Sort; label: string }[] = [
  { id: 'featured', label: 'Recommended' },
  { id: 'low', label: 'Price: low to high' },
  { id: 'high', label: 'Price: high to low' },
  { id: 'name', label: 'Name: A to Z' },
];

/** The same bands as the store's "Under 200 Dhs" collections. */
export const PRICES: { id: string; label: string; min: number; max: number }[] = [
  { id: 'any', label: 'Any price', min: 0, max: Infinity },
  { id: '0-200', label: 'Under AED 200', min: 0, max: 200 },
  { id: '200-400', label: 'AED 200 to 400', min: 200, max: 400 },
  { id: '400-600', label: 'AED 400 to 600', min: 400, max: 600 },
  { id: '600-1000', label: 'AED 600 to 1000', min: 600, max: 1000 },
  { id: '1000-', label: 'AED 1000+', min: 1000, max: Infinity },
];

export const countFilters = (f: Filters) =>
  Number(f.sort !== 'featured') + Number(f.price !== 'any') + f.flowers.length + f.colors.length + Number(f.inStock);

// Product names are in English, so common Arabic words are looked up by their meaning.
const ARABIC_WORDS: Record<string, string> = {
  ورد: 'rose', وردة: 'rose', ورود: 'rose', جوري: 'rose',
  زهور: 'flower', زهرة: 'flower', أزهار: 'flower', باقة: 'bouquet', باقات: 'bouquet', بوكيه: 'bouquet',
  توليب: 'tulip', زنبق: 'lily', ليلي: 'lily', أوركيد: 'orchid', اوركيد: 'orchid', هيدرانجيا: 'hydrangea',
  بالون: 'balloon', بالونات: 'balloon', نبات: 'plant', نباتات: 'plant', شوكولاتة: 'chocolate',
  أحمر: 'red', احمر: 'red', حمراء: 'red', أبيض: 'white', ابيض: 'white', بيضاء: 'white', وردي: 'pink', زهري: 'pink',
  أصفر: 'yellow', اصفر: 'yellow', صفراء: 'yellow', أزرق: 'blue', ازرق: 'blue', زرقاء: 'blue', بنفسجي: 'purple',
  حب: 'love', زفاف: 'wedding', عروس: 'bridal', تخرج: 'graduation', قلب: 'heart',
};

// "Birthday flowers" should find "Birthday Surprise", so these only count on their own.
const FILLER = new Set(['flower', 'bouquet', 'a', 'an', 'the', 'and', 'for', 'of', 'with', 'in', 'some', 'show', 'me', 'find', 'i', 'want']);

/** "Lilies" and "lily", "roses" and "rose" are the same word. */
function singular(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  return word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map(w => singular(ARABIC_WORDS[w] ?? ARABIC_WORDS[w.replace(/^ال/, '')] ?? w));
}

/** Products with every searched word in the name, else in the name or description. */
export function searchProducts(products: ShopifyProduct[], query: string): ShopifyProduct[] {
  const all = words(query);
  if (!all.length) return products;
  const telling = all.filter(w => !FILLER.has(w));
  const wanted = telling.length ? telling : all;
  const find = (text: (p: ShopifyProduct) => string) =>
    products.filter(p => {
      const has = words(text(p));
      return wanted.every(w => has.some(h => h.startsWith(w)));
    });
  const byName = find(p => p.name);
  return byName.length ? byName : find(p => `${p.name} ${p.description}`);
}

/** Whether these filters need to know what every product costs. */
export const usesPrices = (f: Filters) => f.price !== 'any' || f.sort === 'low' || f.sort === 'high';

/** `pays` gives what the customer pays for a product, after discounts, and `colorsOf` its colours. */
export function applyFilters(
  products: ShopifyProduct[],
  { sort, price, flowers, colors, inStock }: Filters,
  pays: (p: ShopifyProduct) => number,
  colorsOf: (p: ShopifyProduct) => string[],
): ShopifyProduct[] {
  const band = PRICES.find(p => p.id === price) ?? PRICES[0];
  const hasAny = (chosen: string[], has: (p: ShopifyProduct) => string[], p: ShopifyProduct) =>
    !chosen.length || has(p).some(v => chosen.includes(v));
  const out = products.filter(
    p =>
      pays(p) >= band.min &&
      pays(p) < band.max &&
      (!inStock || p.available) &&
      hasAny(colors, colorsOf, p) &&
      hasAny(flowers, flowersOf, p),
  );
  if (sort === 'low') out.sort((a, b) => pays(a) - pays(b));
  if (sort === 'high') out.sort((a, b) => pays(b) - pays(a));
  if (sort === 'name') out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

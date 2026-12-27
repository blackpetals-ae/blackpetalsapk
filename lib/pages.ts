// The other pages that can be edited in the App Studio's "App builder", and the pages made
// there. Must match the Studio's src/shared/pages.js.
//
// Category, product and cart have parts the app draws itself (price, cart items…). They sit
// in the same list as the other sections, so the Studio can move them around.

import { readAddOnColumns, readProductColumns } from './columns';
import { parseSection, type HomeSection } from './homeLayout';
import { bool, list, obj, str, text, type Json } from './parse';

export type PartSection = { id: string; type: 'part'; part: string; enabled: boolean; columns: number };
export type PageSection = HomeSection | PartSection;
export type CustomPage = { id: string; title: string; sections: HomeSection[] };

type BuiltInPage = 'category' | 'product' | 'cart';
export type AppPages = Record<BuiltInPage, PageSection[]> & { custom: CustomPage[] };

/** In today's order. Required parts can't be hidden; a locked part is always first. */
const PARTS: Record<BuiltInPage, { part: string; required?: boolean; locked?: boolean }[]> = {
  category: [{ part: 'grid', required: true }],
  product: [
    { part: 'gallery', required: true, locked: true },
    { part: 'title', required: true },
    { part: 'description' },
    { part: 'addOns' },
    { part: 'message' },
  ],
  cart: [{ part: 'items', required: true }, { part: 'addOns' }, { part: 'coupon' }, { part: 'totals', required: true }],
};

const isPart = (section: PageSection, part?: string): section is PartSection =>
  section.type === 'part' && section.part === part;

/** Only the product grid and the add-ons use it. */
const readPartColumns = (part: string, v: unknown): number => (part === 'addOns' ? readAddOnColumns(v) : readProductColumns(v));

/** How many add-ons a page shows side by side. */
export const addOnColumns = (sections: PageSection[]): number =>
  sections.find((s): s is PartSection => isPart(s, 'addOns'))?.columns ?? readAddOnColumns(undefined);

function parsePage(page: BuiltInPage, v: unknown): PageSection[] {
  const parts = PARTS[page];
  const seen = new Set<string>();
  const sections = list<PageSection>(obj(v).sections, [], (o: Json, i) => {
    if (o.type !== 'part') return parseSection(o, i);
    const known = parts.find(p => p.part === o.part);
    if (!known || seen.has(known.part)) return null;
    seen.add(known.part);
    return {
      id: text(o.id, `part-${known.part}`),
      type: 'part',
      part: known.part,
      enabled: known.required || bool(o.enabled, true),
      columns: readPartColumns(known.part, o.columns),
    };
  });
  // A part missing from the saved page goes after its usual neighbour.
  parts.forEach(({ part }, i) => {
    if (seen.has(part)) return;
    const at = sections.findIndex(s => isPart(s, parts[i - 1]?.part)) + 1;
    sections.splice(at, 0, { id: `part-${part}`, type: 'part', part, enabled: true, columns: readPartColumns(part, undefined) });
  });
  const locked = parts.find(p => p.locked);
  return locked
    ? [...sections.filter(s => isPart(s, locked.part)), ...sections.filter(s => !isPart(s, locked.part))]
    : sections;
}

export function parsePages(v: unknown): AppPages {
  const saved = obj(v);
  return {
    category: parsePage('category', saved.category),
    product: parsePage('product', saved.product),
    cart: parsePage('cart', saved.cart),
    custom: list(saved.custom, [], o =>
      str(o.id) ? { id: str(o.id), title: str(o.title), sections: list(o.sections, [], parseSection) } : null,
    ),
  };
}

export const showsPart = (sections: PageSection[], part: string) => sections.some(s => isPart(s, part) && s.enabled);

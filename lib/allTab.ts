// The order of the "All" tab on the Categories screen, chosen in the App Studio. Must match
// the Studio's src/shared/allTab.js.

import { bool, obj, strings } from './parse';

const SORTS = ['best', 'newest', 'low', 'high', 'name'] as const;
export type AllTabSort = (typeof SORTS)[number];

export type AllTab = {
  /** Collection handles. Their products come first, in this order. */
  first: string[];
  /** The order of all the other products. */
  sort: AllTabSort;
  balloonsLast: boolean;
};

export const DEFAULT_ALL_TAB: AllTab = { first: [], sort: 'best', balloonsLast: true };

export function parseAllTab(v: unknown): AllTab {
  const saved = obj(v);
  return {
    first: strings(saved.first),
    sort: SORTS.find(s => s === saved.sort) ?? DEFAULT_ALL_TAB.sort,
    balloonsLast: bool(saved.balloonsLast, DEFAULT_ALL_TAB.balloonsLast),
  };
}

export const BALLOONS = 'balloons';
/** Balloon sets are often only in an occasion's collection, so the name counts too. */
const BALLOON_NAME = /balloon/i;

/** `balloons` are the ids of the Balloons collection, or null to leave balloons where they are. */
export function orderAllTab<T extends { id: string; name: string }>(products: T[], firstIds: string[], balloons: string[] | null): T[] {
  const place = new Map<string, number>();
  firstIds.forEach(id => {
    if (!place.has(id)) place.set(id, place.size);
  });
  const inBalloons = new Set(balloons);
  const rank = (p: T) =>
    balloons && (inBalloons.has(p.id) || BALLOON_NAME.test(p.name)) ? place.size + 1 : (place.get(p.id) ?? place.size);
  // Sorting keeps products of the same rank in the order they came in.
  return products.map(p => ({ p, at: rank(p) })).sort((a, b) => a.at - b.at).map(x => x.p);
}

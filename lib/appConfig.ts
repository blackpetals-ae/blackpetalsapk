// Settings published from the Black Petals App Studio. The Studio saves them in
// Shopify (metaobject bp_app_config, handle "main") and the app reads them from there.
// Nothing saved, a failed request or a bad value all fall back to the app's defaults.

import { DEFAULT_CONTROLS, parseControls, type AppControls } from './appControls';
import { EMIRATES, PICKUP_SHOPS } from './delivery';
import { DEFAULT_SECTIONS, parseHome, type HomeSection } from './homeLayout';
import { parsePages, type AppPages } from './pages';
import { bool, list, obj, str } from './parse';
import { shopifyFetch } from './shopify';

export type PickupShop = {
  /** The website's wording. This is what goes on the order. */
  name: string;
  /** What the customer sees. */
  label: string;
  phone: string;
  hours: string;
};

export type AppConfig = AppControls & {
  /** False until something has been published in the Studio. */
  saved: boolean;
  /** The home screen. */
  sections: HomeSection[];
  pages: AppPages;
  /** Null means the website's two-hour slots. */
  timeSlots: string[] | null;
  emirates: string[];
  pickupEnabled: boolean;
  pickupShops: PickupShop[];
};

export const DEFAULT_CONFIG: AppConfig = {
  ...DEFAULT_CONTROLS,
  saved: false,
  sections: DEFAULT_SECTIONS,
  pages: parsePages(null),
  timeSlots: null,
  emirates: EMIRATES,
  pickupEnabled: true,
  pickupShops: PICKUP_SHOPS.map(s => ({ name: s.name, label: s.name, phone: '', hours: '' })),
};

// The Studio saves every setting at once, including ones nobody touched. Its starting
// time slots and shop names differ from the website's, which the shop team works from,
// so they only count once someone has changed them.
const STUDIO_SLOTS = ['9 AM – 1 PM', '1 PM – 5 PM', '5 PM – 9 PM'];

function parseSlots(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const slots = v.map(x => str(x)).filter(Boolean);
  return slots.length && slots.join() !== STUDIO_SLOTS.join() ? [...new Set(slots)] : null;
}

function parseShops(v: unknown): PickupShop[] {
  const branches = new Map(list(v, [], b => b).map(b => [str(b.id), b]));
  return PICKUP_SHOPS.map(shop => {
    const branch = obj(branches.get(shop.branchId));
    const name = str(branch.name);
    return {
      name: shop.name,
      label: name && name !== shop.studioName ? name : shop.name,
      phone: str(branch.phone),
      hours: str(branch.hours),
    };
  });
}

export function parseConfig(value: unknown): AppConfig {
  const saved = obj(value);
  if (!Object.keys(saved).length) return DEFAULT_CONFIG;
  const emirates = EMIRATES.filter(e => Array.isArray(saved.emirates) && saved.emirates.includes(e));
  return {
    ...parseControls(saved),
    saved: true,
    sections: parseHome(saved.home),
    pages: parsePages(saved.pages),
    timeSlots: parseSlots(saved.timeSlots),
    emirates: emirates.length ? emirates : EMIRATES,
    pickupEnabled: bool(saved.pickupEnabled, true),
    pickupShops: parseShops(saved.branches),
  };
}

/** Throws when Shopify can't be reached or refuses, so the caller can keep what it has. */
export async function fetchConfig(): Promise<AppConfig> {
  const data = await shopifyFetch<any>(
    `query AppConfig {
      metaobject(handle: { type: "bp_app_config", handle: "main" }) {
        field(key: "config") { value }
      }
    }`,
  );
  const value = data.metaobject?.field?.value;
  return value ? parseConfig(JSON.parse(value)) : DEFAULT_CONFIG;
}

/** Shorter name chosen in the Studio, else the collection's own title. */
export function collectionName(config: AppConfig, c: { handle: string; name: string }): string {
  return (config.saved && config.collections.nameOverrides[c.handle]) || c.name;
}

/** True when `version` (like "1.1.0") is older than `minimum`. */
export function isOlder(version: string, minimum: string): boolean {
  const a = version.split('.').map(Number);
  const b = minimum.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0);
  return false;
}

// What each product costs after the shop's automatic Shopify discounts. Shopify doesn't put
// those on the product itself, only on a cart, so the app asks for the price of a trial cart.

import { useEffect, useSyncExternalStore } from 'react';
import { useAppConfig } from './appConfigContext';
import { shopifyFetch } from './shopify';

// The most lines Shopify lists at once. The price filter asks for the whole shop.
const BATCH = 250;
const STALE_AFTER_MS = 10 * 60 * 1000;

/** `share` is the part of the price still paid: 0.85 with 15% off. */
type Sale = { share: number; refresh: number; at: number };
// Replaced, never changed in place, so React notices new answers.
let sales: ReadonlyMap<string, Sale> = new Map();

// ---- Asking Shopify ----------------------------------------------------------

type TrialLine = { id: string; price: number; share: number; discounts: string };

const DISCOUNT_FIELDS = `discountAllocations { ... on CartAutomaticDiscountAllocation { title } }`;

async function trialCart(ids: string[]): Promise<TrialLine[]> {
  const data = await shopifyFetch<any>(
    `mutation TrialCart($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          cost { totalAmount { amount } }
          ${DISCOUNT_FIELDS}
          lines(first: ${BATCH}) {
            nodes {
              merchandise { ... on ProductVariant { id } }
              cost { subtotalAmount { amount } totalAmount { amount } }
              ${DISCOUNT_FIELDS}
            }
          }
        }
        userErrors { message }
      }
    }`,
    {
      input: {
        lines: ids.map(merchandiseId => ({ merchandiseId, quantity: 1 })),
        buyerIdentity: { countryCode: 'AE' },
      },
    },
  );
  const cart = data.cartCreate.cart;
  if (!cart) throw new Error(data.cartCreate.userErrors.map((e: any) => e.message).join(' ') || 'no cart');

  const titles = (of: any) => [...new Set(of.discountAllocations.map((d: any) => d.title))].sort();
  const lines = cart.lines.nodes.map((n: any) => ({
    id: n.merchandise.id,
    price: parseFloat(n.cost.subtotalAmount.amount),
    left: parseFloat(n.cost.totalAmount.amount),
    discounts: JSON.stringify([titles(n), titles(cart)]),
  }));
  // Discounts on the whole order come off the cart total, not off its lines.
  const linesTotal = lines.reduce((sum: number, l: any) => sum + l.left, 0);
  const orderShare = linesTotal ? parseFloat(cart.cost.totalAmount.amount) / linesTotal : 1;
  return lines
    .filter((l: any) => l.price > 0)
    .map((l: any) => ({ id: l.id, price: l.price, share: Math.min(1, (l.left / l.price) * orderShare), discounts: l.discounts }));
}

/**
 * The share of its price each product costs when bought alone. A trial cart holds many products,
 * so it can earn discounts one product doesn't (a minimum spend, buy one get one). The
 * cheapest product of each discount is therefore checked on its own, and a discount it
 * doesn't get in full is left out. The cart page still shows those once they are earned.
 */
export async function saleShares(ids: string[]): Promise<Map<string, number>> {
  const lines = await trialCart(ids);
  const cheapest = new Map<string, TrialLine>();
  for (const l of lines) {
    if (l.share > 0.9999) continue;
    const c = cheapest.get(l.discounts);
    if (!c || l.price < c.price) cheapest.set(l.discounts, l);
  }
  const real = new Set<string>();
  await Promise.all(
    [...cheapest].map(async ([discounts, line]) => {
      const alone = lines.length === 1 ? line : (await trialCart([line.id]))[0];
      if (alone && Math.abs(alone.share - line.share) < 0.001) real.add(discounts);
    }),
  );
  return new Map(ids.map(id => {
    const line = lines.find(l => l.id === id);
    return [id, line && real.has(line.discounts) ? line.share : 1];
  }));
}

// ---- Sharing the answers between screens ---------------------------------------

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

let latestRefresh = 0;
const queued = new Set<string>();
const asking = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

function ask(ids: string[], refresh: number) {
  latestRefresh = Math.max(latestRefresh, refresh);
  for (const id of ids) {
    const known = sales.get(id);
    const fresh = known && known.refresh === latestRefresh && Date.now() - known.at < STALE_AFTER_MS;
    if (id && !fresh && !asking.has(`${latestRefresh}:${id}`)) queued.add(id);
  }
  // Every price on a screen asks for itself, so wait a moment and send them together.
  if (queued.size && !timer) timer = setTimeout(send, 30);
}

function send() {
  timer = null;
  const ids = [...queued];
  queued.clear();
  const refresh = latestRefresh;
  for (let i = 0; i < ids.length; i += BATCH) {
    const batch = ids.slice(i, i + BATCH);
    batch.forEach(id => asking.add(`${refresh}:${id}`));
    saleShares(batch)
      .then(shares => {
        // A slow answer from before a refresh must not replace a newer one.
        const next = new Map(sales);
        shares.forEach((share, id) => {
          if ((next.get(id)?.refresh ?? 0) <= refresh) next.set(id, { share, refresh, at: Date.now() });
        });
        sales = next;
        listeners.forEach(l => l());
      })
      .catch(err => console.warn('[shopify] discounts failed:', String(err)))
      .finally(() => batch.forEach(id => asking.delete(`${refresh}:${id}`)));
  }
}

/** Gives a function that turns a variant's price into what it costs now. Same price until Shopify answers. */
export function useSalePrice(variantIds: string[]): (variantId: string, price: number) => number {
  const { refreshCount } = useAppConfig();
  const known = useSyncExternalStore(subscribe, () => sales, () => sales);
  const key = variantIds.join();
  useEffect(() => {
    if (key) ask(key.split(','), refreshCount);
  }, [key, refreshCount]);
  return (id, price) => Math.round(price * (known.get(id)?.share ?? 1) * 100) / 100;
}

/**
 * A discounted price as the product screens show it: to the nearest whole dirham. The cart and
 * checkout show the exact amount, because that is what Shopify charges.
 */
export function shownPrice(price: number, now: number): number {
  const whole = Math.round(now);
  return now < price && whole > 0 && whole < price ? whole : now;
}

// Add-ons are the products of the Shopify collections chosen in the App Studio ("Balloons"
// until something is chosen), so names, photos and prices always match the store.

import { useEffect, useState } from 'react';
import { useAppConfig } from './appConfigContext';
import { titleOf } from './links';
import { getCategoryTabs, getProductsByCollection } from './shopify';

export type AddOnDef = {
  id: string;
  variantId: string;
  name: string;
  price: number;
  currency: string;
  image: string;
};

/** Add-ons side by side before the customer has to scroll. */
const VISIBLE = 4;

/** The width that shows exactly that many in a row of this width. */
export const addOnWidth = (row: number, gap: number) => (row - gap * (VISIBLE - 1)) / VISIBLE;

/** One chosen collection and its products. */
export type AddOnGroup = { handle: string; name: string; items: AddOnDef[] };

/** The chosen collections in order. Empty or deleted ones, and ones that fail to load, are left out. */
export async function getAddOnGroups(
  handles: string[],
  nameOverrides: Record<string, string>,
  fallbackName: (handle: string) => string,
): Promise<AddOnGroup[]> {
  const [names, lists] = await Promise.all([
    // Names only show when there is more than one collection to pick from.
    handles.length > 1 ? getCategoryTabs(handles, nameOverrides).catch(() => []) : [],
    Promise.allSettled(handles.map(h => getProductsByCollection(h))),
  ]);
  const failed = lists.find(l => l.status === 'rejected');
  if (failed && lists.every(l => l.status === 'rejected')) throw failed.reason;
  return handles
    .map((handle, i) => {
      const list = lists[i];
      return {
        handle,
        name: names.find(n => n.handle === handle)?.name ?? fallbackName(handle),
        items: (list.status === 'fulfilled' ? list.value : []).map(p => ({
          id: p.id,
          variantId: p.variantId,
          name: p.name,
          price: p.price,
          currency: p.currency,
          image: p.image,
        })),
      };
    })
    .filter(g => g.items.length > 0);
}

/** The add-ons on offer, and the collection the customer is looking at. */
export function useAddOns() {
  const { config, refreshCount } = useAppConfig();
  const { addOnsEnabled, addOnsCollections } = config.product;
  const [groups, setGroups] = useState<AddOnGroup[]>([]);
  const [picked, setPicked] = useState('');

  useEffect(() => {
    if (!addOnsEnabled) return;
    let mounted = true;
    getAddOnGroups(addOnsCollections, config.collections.nameOverrides, titleOf(config, []))
      .then(list => mounted && setGroups(list))
      .catch(err => console.warn('[shopify] add-ons failed:', String(err)));
    return () => {
      mounted = false;
    };
  }, [addOnsEnabled, addOnsCollections, config, refreshCount]);

  return { groups, group: groups.find(g => g.handle === picked) ?? groups[0], pick: setPicked };
}

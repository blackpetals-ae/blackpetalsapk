// The discount Shopify takes off everything by itself, such as "15% off entire order".
//
// Shopify doesn't put automatic discounts in its product prices. It only works them out
// for a cart, so the app asks what a cart with just the cheapest product would get. A
// discount with a minimum spend, or for some products only, is therefore not shown on
// the prices. The cart and checkout show every kind.

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAppConfig } from './appConfigContext';
import { shopifyFetch } from './shopify';

/** Percentage taken off every order. 0 when there is none. */
async function fetchPercentOff(): Promise<number> {
  const { products } = await shopifyFetch<any>(
    `{ products(first: 1, sortKey: PRICE, query: "available_for_sale:true AND variants.price:>0") {
      nodes { variants(first: 1) { nodes { id } } }
    } }`,
  );
  const merchandiseId = products.nodes[0]?.variants.nodes[0]?.id;
  if (!merchandiseId) return 0;
  const { cartCreate } = await shopifyFetch<any>(
    `mutation($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          discountAllocations {
            targetType
            discountApplication { value { ... on PricingPercentageValue { percentage } } }
          }
        }
      }
    }`,
    { input: { lines: [{ merchandiseId, quantity: 1 }], buyerIdentity: { countryCode: 'AE' } } },
  );
  // Discounts on the whole order are listed on the cart, ones for certain products on its lines.
  const percents = (cartCreate.cart?.discountAllocations ?? [])
    .filter((d: any) => d.targetType === 'LINE_ITEM')
    .map((d: any) => d.discountApplication.value.percentage ?? 0);
  return Math.max(0, ...percents);
}

const SaleContext = createContext(0);

export function SaleProvider({ children }: { children: React.ReactNode }) {
  const [percentOff, setPercentOff] = useState(0);
  // The settings are read again when the customer comes back to the app, so a sale that
  // started or ended meanwhile is noticed then too.
  const { config, refreshCount } = useAppConfig();

  useEffect(() => {
    let current = true;
    fetchPercentOff()
      .then(p => current && setPercentOff(p))
      .catch(err => console.warn('[shopify] sale check failed:', String(err)));
    return () => {
      current = false;
    };
  }, [config, refreshCount]);

  return <SaleContext.Provider value={percentOff}>{children}</SaleContext.Provider>;
}

export const usePercentOff = () => useContext(SaleContext);

/** What the customer pays for something at this price, to the fils. */
export const salePrice = (price: number, percentOff: number) =>
  Math.round(price * (100 - percentOff)) / 100;

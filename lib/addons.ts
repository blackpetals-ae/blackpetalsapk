// Add-ons are the products in the Shopify "Balloons" collection, so names,
// photos and prices always match the store.

import { getProductsByCollection } from './shopify';

export type AddOnDef = {
  id: string;
  variantId: string;
  name: string;
  price: number;
  currency: string;
  image: string;
};

export const ADD_ON_COLLECTION = 'balloons';

export async function getAddOns(): Promise<AddOnDef[]> {
  const products = await getProductsByCollection(ADD_ON_COLLECTION);
  return products.map(p => ({
    id: p.id,
    variantId: p.variantId,
    name: p.name,
    price: p.price,
    currency: p.currency,
    image: p.image,
  }));
}

// Add-ons are the products of one Shopify collection ("Balloons" unless the App Studio
// says otherwise), so names, photos and prices always match the store.

import { getProductsByCollection } from './shopify';

export type AddOnDef = {
  id: string;
  variantId: string;
  name: string;
  price: number;
  currency: string;
  image: string;
};

export async function getAddOns(collection: string): Promise<AddOnDef[]> {
  const products = await getProductsByCollection(collection);
  return products.map(p => ({
    id: p.id,
    variantId: p.variantId,
    name: p.name,
    price: p.price,
    currency: p.currency,
    image: p.image,
  }));
}

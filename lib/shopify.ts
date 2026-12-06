// Shopify Storefront API client + data helpers for Bloomify.
//
// Credentials come from .env (EXPO_PUBLIC_* vars are inlined into the app at
// build time by Expo). The fallbacks keep the app working even if the env vars
// aren't picked up for some reason.

const SHOPIFY_DOMAIN = process.env.EXPO_PUBLIC_SHOPIFY_DOMAIN as string;
const STOREFRONT_TOKEN = process.env.EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN as string;
if (!SHOPIFY_DOMAIN || !STOREFRONT_TOKEN) {
  throw new Error(
    'Missing EXPO_PUBLIC_SHOPIFY_DOMAIN or EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN in .env'
  );
}
const API_VERSION = process.env.EXPO_PUBLIC_SHOPIFY_API_VERSION ?? '2024-10';

const ENDPOINT = `https://${SHOPIFY_DOMAIN}/api/${API_VERSION}/graphql.json`;

// ---- App-facing types (shape the UI screens expect) -----------------------

export type ShopifyProduct = {
  id: string;
  handle: string;
  name: string;
  price: number;
  currency: string;
  description: string;
  image: string;
  images: string[];
  /** First variant: what gets added to a Shopify cart. */
  variantId: string;
  available: boolean;
};

export type ShopifyCollection = {
  id: string;
  handle: string;
  name: string;
  items: string; // e.g. "12 Items" (used by the home category cards)
  image: string;
};

// ---- Low-level GraphQL fetch ----------------------------------------------

export async function shopifyFetch<T>(query: string, variables: Record<string, any> = {}): Promise<T> {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': STOREFRONT_TOKEN,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(`Shopify request failed: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  if (json.errors) {
    throw new Error(`Shopify GraphQL error: ${JSON.stringify(json.errors)}`);
  }
  return json.data as T;
}

// ---- Helpers ---------------------------------------------------------------

// Shopify's CDN resizes images on the fly; asking for a phone-sized version
// instead of the multi-megabyte original makes lists far faster.
export function thumb(url: string, width = 600): string {
  if (!url || !url.includes('cdn.shopify.com')) return url;
  return url + (url.includes('?') ? '&' : '?') + `width=${width}`;
}

// Simple in-memory cache so revisiting a screen is instant.
const cache = new Map<string, Promise<any>>();
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key);
  if (!p) {
    p = load().catch(err => {
      cache.delete(key); // don't cache failures
      throw err;
    });
    cache.set(key, p);
  }
  return p;
}

// ---- Mappers ---------------------------------------------------------------

const PLACEHOLDER_IMAGE =
  'https://via.placeholder.com/600x800.png?text=No+Image';

const PRODUCT_FIELDS = `
  id
  handle
  title
  description
  priceRange { minVariantPrice { amount currencyCode } }
  images(first: 1) { edges { node { url } } }
  variants(first: 1) { edges { node { id availableForSale } } }
`;

function mapProduct(node: any): ShopifyProduct {
  const images: string[] =
    node.images?.edges?.map((e: any) => e.node.url).filter(Boolean) ?? [];
  const priceObj = node.priceRange?.minVariantPrice;
  return {
    id: node.id,
    handle: node.handle,
    name: node.title,
    price: priceObj ? parseFloat(priceObj.amount) : 0,
    currency: priceObj?.currencyCode ?? 'AED',
    description: node.description ?? '',
    image: images[0] ? thumb(images[0], 600) : PLACEHOLDER_IMAGE,
    images: images.length ? images.map(u => thumb(u, 900)) : [PLACEHOLDER_IMAGE],
    variantId: node.variants?.edges?.[0]?.node?.id ?? '',
    available: node.variants?.edges?.[0]?.node?.availableForSale ?? true,
  };
}

// ---- Public data helpers ---------------------------------------------------

export async function getProducts(first = 30): Promise<ShopifyProduct[]> {
  const query = `
    query Products($first: Int!) {
      products(first: $first) {
        edges {
          node {
            id
            handle
            title
            description
            priceRange { minVariantPrice { amount currencyCode } }
            images(first: 5) { edges { node { url } } }
          }
        }
      }
    }
  `;
  const data = await shopifyFetch<any>(query, { first });
  return data.products.edges.map((e: any) => mapProduct(e.node));
}

const COLLECTION_FIELDS = `
  id
  handle
  title
  image { url }
  products(first: 1) { edges { node { images(first: 1) { edges { node { url } } } } } }
`;

function mapCollection(node: any): ShopifyCollection {
  const firstProductImage = node.products?.edges?.[0]?.node?.images?.edges?.[0]?.node?.url;
  return {
    id: node.id,
    handle: node.handle,
    name: node.title.trim(),
    items: 'View items',
    image: thumb(node.image?.url ?? firstProductImage ?? PLACEHOLDER_IMAGE, 400),
  };
}

// Fetches every collection in the store (paginated, 250 per page).
export function getCollections(max = 1000): Promise<ShopifyCollection[]> {
  return cached(`collections:${max}`, () => fetchCollections(max));
}
async function fetchCollections(max: number): Promise<ShopifyCollection[]> {
  const query = `
    query Collections($after: String) {
      collections(first: 250, after: $after) {
        pageInfo { hasNextPage endCursor }
        edges { node { ${COLLECTION_FIELDS} } }
      }
    }
  `;
  const out: ShopifyCollection[] = [];
  let after: string | null = null;
  while (out.length < max) {
    const data: any = await shopifyFetch<any>(query, { after });
    out.push(...data.collections.edges.map((e: any) => mapCollection(e.node)));
    if (!data.collections.pageInfo.hasNextPage) break;
    after = data.collections.pageInfo.endCursor;
  }
  return out;
}

// Collections linked from a Shopify navigation menu (Online Store -> Navigation),
// flattened across dropdown levels and de-duplicated, in menu order.
// Returns null if the menu doesn't exist.
export async function getMenuCollections(menuHandle: string): Promise<ShopifyCollection[] | null> {
  const col = `resource { ... on Collection { ${COLLECTION_FIELDS} } }`;
  const query = `
    query Menu($handle: String!) {
      menu(handle: $handle) {
        items { title ${col} items { title ${col} items { title ${col} } } }
      }
    }
  `;
  const data = await shopifyFetch<any>(query, { handle: menuHandle });
  if (!data.menu) return null;
  const seen = new Set<string>();
  const out: ShopifyCollection[] = [];
  const walk = (items: any[] = []) => {
    for (const it of items) {
      const node = it.resource;
      if (node?.handle && !seen.has(node.handle)) {
        seen.add(node.handle);
        out.push({ ...mapCollection(node), name: (it.title ?? node.title).trim() });
      }
      walk(it.items);
    }
  };
  walk(data.menu.items);
  return out;
}

// Fetches every product in the store (paginated).
export function getAllProducts(max = 1000): Promise<ShopifyProduct[]> {
  return cached(`products:${max}`, () => fetchAllProducts(max));
}
async function fetchAllProducts(max: number): Promise<ShopifyProduct[]> {
  const query = `
    query AllProducts($after: String) {
      products(first: 250, after: $after) {
        pageInfo { hasNextPage endCursor }
        edges { node { ${PRODUCT_FIELDS} } }
      }
    }
  `;
  const out: ShopifyProduct[] = [];
  let after: string | null = null;
  while (out.length < max) {
    const data: any = await shopifyFetch<any>(query, { after });
    out.push(...data.products.edges.map((e: any) => mapProduct(e.node)));
    if (!data.products.pageInfo.hasNextPage) break;
    after = data.products.pageInfo.endCursor;
  }
  return out;
}

export function getProductsByCollection(
  handle: string,
  first = 250,
): Promise<ShopifyProduct[]> {
  return cached(`collection:${handle}:${first}`, () => fetchProductsByCollection(handle, first));
}
async function fetchProductsByCollection(
  handle: string,
  first: number,
): Promise<ShopifyProduct[]> {
  const query = `
    query CollectionProducts($handle: String!, $first: Int!) {
      collectionByHandle(handle: $handle) {
        products(first: $first) {
          edges {
            node { ${PRODUCT_FIELDS} }
          }
        }
      }
    }
  `;
  const data = await shopifyFetch<any>(query, { handle, first });
  const edges = data.collectionByHandle?.products?.edges ?? [];
  return edges.map((e: any) => mapProduct(e.node));
}

export type ProductMedia =
  | { type: 'image'; url: string }
  | { type: 'video'; url: string; poster: string };

export type ProductDetails = { description: string; media: ProductMedia[] };

// Full product detail: every gallery image/video and the complete description.
export function getProductDetails(id: string): Promise<ProductDetails> {
  return cached(`details:${id}`, async () => {
    const query = `
      query ProductDetails($id: ID!) {
        node(id: $id) {
          ... on Product {
            description
            media(first: 30) {
              edges {
                node {
                  mediaContentType
                  previewImage { url }
                  ... on MediaImage { image { url } }
                  ... on Video { sources { url mimeType } }
                  ... on ExternalVideo { embedUrl originUrl }
                }
              }
            }
          }
        }
      }
    `;
    const data = await shopifyFetch<any>(query, { id });
    const node = data.node ?? {};
    const media: ProductMedia[] = [];
    for (const e of node.media?.edges ?? []) {
      const m = e.node;
      const poster = m.previewImage?.url ? thumb(m.previewImage.url, 900) : '';
      if (m.mediaContentType === 'IMAGE' && m.image?.url) {
        media.push({ type: 'image', url: thumb(m.image.url, 900) });
      } else if (m.mediaContentType === 'VIDEO') {
        const src = (m.sources ?? []).find((x: any) => x.mimeType === 'video/mp4') ?? m.sources?.[0];
        if (src?.url) media.push({ type: 'video', url: src.url, poster });
      } else if (m.mediaContentType === 'EXTERNAL_VIDEO') {
        const url = m.originUrl ?? m.embedUrl;
        if (url) media.push({ type: 'video', url, poster });
      }
    }
    return { description: node.description ?? '', media };
  });
}

export function formatPrice(price: number, currency: string): string {
  return `${currency} ${price.toFixed(2)}`;
}

// ---- App navigation config (which Shopify menus / collections drive what) ----

// "Shop by Occasion" and "Seasonal Collections" mirror the grouped dropdowns on
// the website. Each item is matched to its Shopify collection by handle; titles
// and images come from Shopify, and items whose collection doesn't exist are skipped.
export type CollectionGroupDef = { title: string; handles: string[] };

export const OCCASION_GROUPS: CollectionGroupDef[] = [
  { title: 'Romantic', handles: ['love', 'anniversary', 'valentines-special'] },
  { title: 'Celebrations', handles: ['wedding', 'bridal-bouquet', 'birthday', 'celebration', 'congratulations'] },
  {
    title: 'Thoughtful Gestures',
    handles: [
      'thank-you', 'friendship', 'get-well-soon', 'corporate-flowers', 'i-am-sorry',
      'sympathy-flowers', 'miss-you-collection', 'preserved-roses', 'housewarming-flowers',
      'just-because',
    ],
  },
  { title: 'Special People', handles: ['for-him', 'for-her', 'for-baby'] },
];

export const SEASONAL_GROUPS: CollectionGroupDef[] = [
  {
    title: 'Islamic Occasions',
    handles: ['ramadan-bouquet', 'eid-al-fitr-collection', 'eid-al-adha-collection', 'hajj-collection', 'islamic-new-year'],
  },
  {
    title: 'Special Days',
    handles: ['emirati-womens-day', 'mothers-day', 'fathers-day', 'womens-day', 'teachers-day-collection', 'graduation-collection'],
  },
  {
    title: 'Festive Collections',
    handles: ['valentines-special', 'new-year-collection', 'uae-national-day', 'halloween', 'diwali', 'christmas'],
  },
];

// Short display names for collections whose Shopify title is long / SEO-style.
const NAME_OVERRIDES: Record<string, string> = {
  'ramadan-bouquet': 'Ramadan Collection',
  'eid-al-fitr-collection': 'Eid Al Fitr',
  'eid-al-adha-collection': 'Eid Al Adha',
  'new-year-collection': 'New Year Collection',
  'teachers-day-collection': "Teacher's Day",
  'graduation-collection': 'Graduation',
  'miss-you-collection': 'Miss You',
};

export type CollectionGroup = { title: string; items: ShopifyCollection[] };

export async function getCollectionGroups(type: 'occasions' | 'seasonal'): Promise<CollectionGroup[]> {
  const defs = type === 'occasions' ? OCCASION_GROUPS : SEASONAL_GROUPS;
  const all = await getCollections();
  const byHandle = new Map(all.map(c => [c.handle, c]));
  return defs
    .map(g => ({
      title: g.title,
      items: g.handles
        .map(h => byHandle.get(h))
        .filter((c): c is ShopifyCollection => !!c)
        .map(c => ({ ...c, name: NAME_OVERRIDES[c.handle] ?? c.name })),
    }))
    .filter(g => g.items.length > 0);
}

// Collections shown as tabs next to "All" on the Categories screen (in order).
export const CATEGORY_COLLECTION_HANDLES = [
  '100-roses', '500-roses', 'preserved-roses', 'lily-bouquets',
  'sunflower-bouquets', 'tulip-bouquets', 'hydrangea-bouquets',
  'luxury-bouquet', 'balloons', 'plants',
];

export async function getCategoryTabs(): Promise<{ handle: string; name: string }[]> {
  const all = await getCollections();
  return CATEGORY_COLLECTION_HANDLES
    .map(h => all.find(c => c.handle === h))
    .filter((c): c is ShopifyCollection => !!c)
    .map(c => ({
      handle: c.handle,
      // "Lily Bouquets" -> "Lily", "100 Roses Bouquets" -> "100 Roses"
      name: c.name.replace(/\s+bouquets?$/i, ''),
    }));
}

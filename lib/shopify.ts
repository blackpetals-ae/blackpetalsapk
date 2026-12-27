// Shopify Storefront API client + data helpers for Bloomify.
//
// Credentials come from .env (EXPO_PUBLIC_* vars are inlined into the app at
// build time by Expo). The fallbacks keep the app working even if the env vars
// aren't picked up for some reason.

import { BALLOONS, orderAllTab, type AllTab, type AllTabSort } from './allTab';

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
// What the cache held before the last refresh, kept in case Shopify can't be reached.
const previous = new Map<string, Promise<any>>();
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key);
  if (!p) {
    const request: Promise<T> = load().catch(err => {
      if (cache.get(key) === request) cache.delete(key); // don't cache failures
      const old = previous.get(key);
      if (old && old !== request) return old;
      throw err;
    });
    cache.set(key, request);
    p = request;
  }
  return p;
}

/** Makes the next read of everything come from Shopify again. */
export function expireShopData() {
  cache.forEach((p, key) => previous.set(key, p));
  cache.clear();
}

/** Resolves when everything being read right now has arrived or failed. */
export async function shopDataLoaded(): Promise<void> {
  await Promise.allSettled([...cache.values()]);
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
export function getAllProducts(sort: AllTabSort = 'best', max = 1000): Promise<ShopifyProduct[]> {
  return cached(`products:${sort}:${max}`, () => fetchAllProducts(sort, max));
}
const SHOPIFY_SORT: Record<AllTabSort, string> = {
  best: 'sortKey: BEST_SELLING',
  newest: 'sortKey: CREATED_AT, reverse: true',
  low: 'sortKey: PRICE',
  high: 'sortKey: PRICE, reverse: true',
  name: 'sortKey: TITLE',
};
async function fetchAllProducts(sort: AllTabSort, max: number): Promise<ShopifyProduct[]> {
  const query = `
    query AllProducts($after: String) {
      products(first: 250, after: $after, ${SHOPIFY_SORT[sort]}) {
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

/** Ids of every product in a collection, in the collection's own order. Empty when it doesn't exist. */
function getCollectionProductIds(handle: string): Promise<string[]> {
  return cached(`collection-ids:${handle}`, async () => {
    const out: string[] = [];
    let after: string | null = null;
    do {
      const data: any = await shopifyFetch<any>(
        `query CollectionProductIds($handle: String!, $after: String) {
          collectionByHandle(handle: $handle) {
            products(first: 250, after: $after) { pageInfo { hasNextPage endCursor } edges { node { id } } }
          }
        }`,
        { handle, after },
      );
      const page = data.collectionByHandle?.products;
      out.push(...(page?.edges ?? []).map((e: any) => e.node.id));
      after = page?.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
    } while (after);
    return out;
  });
}

/** Every product, in the order chosen for the "All" tab. A collection that fails to load only loses its place. */
export async function getAllTabProducts({ first, sort, balloonsLast }: AllTab): Promise<ShopifyProduct[]> {
  const ids = (handle: string) => getCollectionProductIds(handle).catch(() => []);
  const [products, balloons, ...firstIds] = await Promise.all([
    getAllProducts(sort),
    balloonsLast ? ids(BALLOONS) : [],
    ...first.map(ids),
  ]);
  return orderAllTab(products, firstIds.flat(), balloonsLast ? balloons : null);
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

/** The website's "Colors" filter, set in Shopify under Search & Discovery. */
const COLOR_FILTER = 'filter.p.m.custom.colors_list';

/**
 * Colours of each product, by product id. The app may not be allowed to read the field that
 * holds them, but anyone may filter by it, so this asks which products each colour has.
 */
export function getProductColors(): Promise<Map<string, string[]>> {
  return cached('product-colors', async () => {
    const data = await shopifyFetch<any>(
      `{ search(query: "", types: PRODUCT, first: 1) { productFilters { id values { label input } } } }`,
    );
    const values: { label: string; input: string }[] =
      data.search.productFilters.find((f: any) => f.id === COLOR_FILTER)?.values ?? [];
    const colors = new Map<string, string[]>();
    let pages = values.map(v => ({ color: v.label, filter: JSON.parse(v.input), after: null as string | null }));
    while (pages.length) {
      const found: any = await shopifyFetch<any>(
        `query ProductColors(${pages.map((_, i) => `$f${i}: ProductFilter!, $a${i}: String`).join(', ')}) {
          ${pages
            .map(
              (_, i) => `c${i}: search(query: "", types: PRODUCT, first: 250, after: $a${i}, productFilters: [$f${i}]) {
                pageInfo { hasNextPage endCursor } nodes { ... on Product { id } }
              }`,
            )
            .join('\n')}
        }`,
        Object.fromEntries(pages.flatMap((p, i) => [[`f${i}`, p.filter], [`a${i}`, p.after]])),
      );
      pages.forEach((p, i) =>
        found[`c${i}`].nodes.forEach((n: any) => colors.set(n.id, [...(colors.get(n.id) ?? []), p.color])),
      );
      pages = pages
        .map((p, i) => ({ ...p, after: found[`c${i}`].pageInfo.endCursor, more: found[`c${i}`].pageInfo.hasNextPage }))
        .filter(p => p.more);
    }
    return colors;
  });
}

/** Products in the order asked for. Ones no longer in the store are left out. */
export function getProductsByIds(ids: string[]): Promise<ShopifyProduct[]> {
  return cached(`products:${ids.join()}`, async () => {
    const data = await shopifyFetch<any>(
      `query ProductsByIds($ids: [ID!]!) { nodes(ids: $ids) { ... on Product { ${PRODUCT_FIELDS} } } }`,
      { ids },
    );
    return data.nodes.filter((n: any) => n?.id).map(mapProduct);
  });
}

export type ProductMedia =
  | { type: 'image'; url: string }
  | { type: 'video'; url: string; poster: string };

export type ProductDetails = {
  description: string;
  media: ProductMedia[];
  /** Current name and price. Null when the product is no longer in the store. */
  product: ShopifyProduct | null;
};

// Full product detail: every gallery image/video, the complete description and the current price.
export function getProductDetails(id: string): Promise<ProductDetails> {
  return cached(`details:${id}`, async () => {
    const query = `
      query ProductDetails($id: ID!) {
        node(id: $id) {
          ... on Product {
            ${PRODUCT_FIELDS}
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
    return { description: node.description ?? '', media, product: node.id ? mapProduct(node) : null };
  });
}

/** Current price of each variant. Ones no longer in the store are left out. */
export function getVariantPrices(ids: string[]): Promise<Map<string, number>> {
  return cached(`prices:${ids.join()}`, async () => {
    const data = await shopifyFetch<any>(
      `query VariantPrices($ids: [ID!]!) { nodes(ids: $ids) { ... on ProductVariant { id price { amount } } } }`,
      { ids },
    );
    return new Map<string, number>(
      data.nodes.filter((n: any) => n?.price).map((n: any) => [n.id, parseFloat(n.price.amount)]),
    );
  });
}

export function formatPrice(price: number, currency: string): string {
  return `${currency} ${price.toFixed(2)}`;
}

// ---- Collection lists (which ones to show is set in lib/appControls.ts) ----

export type CollectionGroup = { title: string; items: ShopifyCollection[] };

/** Collections of each group, matched by handle. Ones that don't exist in Shopify are skipped. */
export async function getCollectionGroups(
  defs: { title: string; handles: string[] }[],
  nameOverrides: Record<string, string>,
): Promise<CollectionGroup[]> {
  const all = await getCollections();
  const byHandle = new Map(all.map(c => [c.handle, c]));
  return defs
    .map(g => ({
      title: g.title,
      items: g.handles
        .map(h => byHandle.get(h))
        .filter((c): c is ShopifyCollection => !!c)
        .map(c => ({ ...c, name: nameOverrides[c.handle] ?? c.name })),
    }))
    .filter(g => g.items.length > 0);
}

/** Collections shown as tabs next to "All" on the Categories screen, in order. */
export async function getCategoryTabs(
  handles: string[],
  nameOverrides: Record<string, string>,
): Promise<{ handle: string; name: string }[]> {
  const all = await getCollections();
  return handles
    .map(h => all.find(c => c.handle === h))
    .filter((c): c is ShopifyCollection => !!c)
    .map(c => ({
      handle: c.handle,
      // "Lily Bouquets" -> "Lily", "100 Roses Bouquets" -> "100 Roses"
      name: nameOverrides[c.handle] ?? c.name.replace(/\s+bouquets?$/i, ''),
    }));
}

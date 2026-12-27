// A shop's Google reviews. They come through the App Studio's server, which holds the
// Google key and leaves out reviews below 4 stars.

import type { Language } from './language';
import { bool, https, list, obj, str } from './parse';

const REVIEWS_URL = 'https://blackpetalsapk-admin.bpshopifydubai.workers.dev/api/reviews';

export type Review = {
  id: string;
  rating: number;
  text: string;
  /** Google translated the text into the customer's language. */
  translated: boolean;
  /** "2 weeks ago", in the customer's language. */
  when: string;
  author: string;
  photo: string;
  authorUrl: string;
  url: string;
};

export type ShopReviews = { name: string; rating: number; count: number; url: string; reviews: Review[] };

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

async function load(placeId: string, language: Language): Promise<ShopReviews> {
  const res = await fetch(`${REVIEWS_URL}?place=${encodeURIComponent(placeId)}&lang=${language}`);
  if (!res.ok) throw new Error(`Reviews request failed: ${res.status}`);
  const shop = obj(await res.json());
  return {
    name: str(shop.name),
    rating: num(shop.rating),
    count: num(shop.count),
    url: https(shop.url),
    reviews: list(shop.reviews, [], (r, i) => ({
      id: str(r.id) || `review-${i}`,
      rating: num(r.rating),
      text: str(r.text, '', 5000),
      translated: bool(r.translated, false),
      when: str(r.when),
      author: str(r.author),
      photo: https(r.photo),
      authorUrl: https(r.authorUrl),
      url: https(r.url),
    })),
  };
}

// Google charges for each request and doesn't allow storing reviews, so they are asked for
// once each time the app is opened and only kept in memory.
const loaded = new Map<string, Promise<ShopReviews>>();

export function getReviews(placeId: string, language: Language): Promise<ShopReviews> {
  const key = `${placeId} ${language}`;
  let request = loaded.get(key);
  if (!request) {
    request = load(placeId, language);
    loaded.set(key, request);
    request.catch(() => loaded.delete(key));
  }
  return request;
}

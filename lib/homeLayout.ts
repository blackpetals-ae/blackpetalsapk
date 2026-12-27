// The sections pages are made of, edited in the App Studio under "App builder".
// Must match the Studio's src/shared/homeLayout.js.

import { readColumns } from './columns';
import { uaeDate } from './delivery';
import { bool, color, day, https, int, list, obj, str, text } from './parse';

export type AppLink =
  | { type: 'none' }
  | { type: 'collection'; value: string }
  | { type: 'screen'; value: string }
  | { type: 'page'; value: string }
  | { type: 'url'; value: string }
  | { type: 'support' };

/** A banner or offer can be hidden, or shown only between two dates (both included). */
type Dated = { id: string; enabled: boolean; startsAt: string; endsAt: string };

export type Slide = Dated & {
  badge: string;
  title: string;
  subtitle: string;
  image: string;
  button: string;
  link: AppLink;
};

export type Offer = Dated & {
  title: string;
  subtitle: string;
  code: string;
  image: string;
  color: string;
  link: AppLink;
};

export type CategoryCard = { id: string; name: string; subtitle: string; image: string; link: AppLink };

/** Empty colours, "m" and "rounded" are the app's normal look. */
export type SectionStyle = {
  background: string;
  textColor: string;
  titleSize: 's' | 'm' | 'l';
  shape: 'square' | 'rounded' | 'round';
};

/** Width divided by height. */
export const IMAGE_RATIOS = { strip: 3, wide: 16 / 9, square: 1, tall: 4 / 5 };

export type Review = { id: string; author: string; rating: number; text: string };

export type HomeSection = { id: string; enabled: boolean; style: SectionStyle } & (
  | { type: 'announcement'; text: string; color: string; link: AppLink }
  | { type: 'slider'; autoplay: boolean; slides: Slide[] }
  | { type: 'quickActions' }
  | { type: 'categories'; title: string; source: 'auto' | 'custom'; columns: number; items: CategoryCard[] }
  | { type: 'offers'; title: string; items: Offer[] }
  | { type: 'products'; title: string; collection: string; limit: number }
  | { type: 'image'; image: string; size: keyof typeof IMAGE_RATIOS; link: AppLink }
  | { type: 'text'; title: string; body: string; align: 'left' | 'center'; button: string; link: AppLink }
  | { type: 'video'; title: string; image: string; url: string }
  | { type: 'countdown'; title: string; endsAt: number; color: string; link: AppLink }
  | { type: 'tiles'; title: string; layout: 'row' | 'grid'; columns: number; items: CategoryCard[] }
  | { type: 'spacer'; height: number; line: boolean }
  | { type: 'reviews'; title: string; url: string; items: Review[] }
);

export const DEFAULT_BANNER_IMAGE =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuAwIJ8ayTBFr4UjgfZSH7KRPddwSPfYsQHjVvFD5UlQaLxgN8-1lMy7KCadMojySEfJvgPWzibR_4tAfXASf3_QJplLBokHrKvc6cffBzA9Yza4EXAJpuSg5OboAS5ar13HYp5BxOft5G6Nyz8drPs9Vb79JGX1cr6y-mQGSrfD_FFNbiN9BNxkskP3bxOxVKdU0sRwKDVkl1yjLAesa7WfU2cCyFyRifbVtHhvE4FQsS0OUr0U6ArNgld9m30igVPwRjCkp8Dbj_Y';

const RED = '#d60407';

const DEFAULT_STYLE: SectionStyle = { background: '', textColor: '', titleSize: 'm', shape: 'rounded' };

/** What the app shows until something is published in the Studio. */
export const DEFAULT_SECTIONS: HomeSection[] = [
  {
    id: 'hero',
    type: 'slider',
    enabled: true,
    style: DEFAULT_STYLE,
    autoplay: true,
    slides: [
      {
        id: 'slide-main',
        enabled: true,
        badge: 'Limited Offer',
        title: 'New Year Special',
        subtitle: 'Start 2027 with fresh flowers',
        image: DEFAULT_BANNER_IMAGE,
        button: 'Shop Now',
        link: { type: 'collection', value: 'new-year-collection' },
        startsAt: '',
        endsAt: '',
      },
    ],
  },
  { id: 'quick', type: 'quickActions', enabled: true, style: DEFAULT_STYLE },
  { id: 'cats', type: 'categories', enabled: true, style: DEFAULT_STYLE, title: 'Shop by Category', source: 'auto', columns: 2, items: [] },
];

// The screens the Studio offers. Anything else is ignored, so a link can't open a
// screen this version of the app doesn't have.
const SCREENS = [
  '/category',
  '/collections?type=all',
  '/collections?type=occasions',
  '/collections?type=seasonal',
  '/cart',
  '/myorders',
  '/trackorder',
  '/orderreceipt',
  '/profile',
  '/wishlist',
  '/updatelog',
];

export function parseLink(v: unknown): AppLink {
  const { type, value } = obj(v);
  if (type === 'support') return { type };
  if ((type === 'collection' || type === 'page') && str(value)) return { type, value: str(value) };
  if (type === 'screen' && SCREENS.includes(str(value))) return { type, value: str(value) };
  if (type === 'url' && https(value)) return { type, value: https(value) };
  return { type: 'none' };
}

const dated = (o: Record<string, unknown>, i: number): Dated => ({
  id: text(o.id, `item-${i}`),
  enabled: bool(o.enabled, true),
  startsAt: day(o.startsAt),
  endsAt: day(o.endsAt),
});

const parseCard = (c: Record<string, unknown>, n: number): CategoryCard => ({
  id: text(c.id, `cat-${n}`),
  name: str(c.name),
  subtitle: str(c.subtitle),
  image: https(c.image),
  link: parseLink(c.link),
});

function parseStyle(v: unknown): SectionStyle {
  const o = obj(v);
  return {
    background: color(o.background, ''),
    textColor: color(o.textColor, ''),
    titleSize: o.titleSize === 's' || o.titleSize === 'l' ? o.titleSize : 'm',
    shape: o.shape === 'square' || o.shape === 'round' ? o.shape : 'rounded',
  };
}

/** The Studio saves "2027-03-01T18:00", which is UAE time. 0 when there is none. */
const uaeTime = (v: unknown): number =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? Date.parse(`${v}:00+04:00`) || 0 : 0;

export function parseSection(o: Record<string, unknown>, i: number): HomeSection | null {
  const base = { id: text(o.id, `section-${i}`), enabled: bool(o.enabled, true), style: parseStyle(o.style) };
  switch (o.type) {
    case 'announcement':
      return { ...base, type: o.type, text: str(o.text), color: color(o.color, RED), link: parseLink(o.link) };
    case 'slider':
      return {
        ...base,
        type: o.type,
        autoplay: bool(o.autoplay, true),
        slides: list(o.slides, [], (s, n) => ({
          ...dated(s, n),
          badge: str(s.badge),
          title: str(s.title),
          subtitle: str(s.subtitle),
          image: https(s.image) || DEFAULT_BANNER_IMAGE,
          button: str(s.button),
          link: parseLink(s.link),
        })),
      };
    case 'quickActions':
      return { ...base, type: o.type };
    case 'categories':
      return {
        ...base,
        type: o.type,
        title: text(o.title, 'Shop by Category'),
        source: o.source === 'custom' ? 'custom' : 'auto',
        columns: readColumns(o.columns, 2),
        items: list(o.items, [], parseCard),
      };
    case 'offers':
      return {
        ...base,
        type: o.type,
        title: text(o.title, 'Offers for you'),
        items: list(o.items, [], (x, n) => ({
          ...dated(x, n),
          title: str(x.title),
          subtitle: str(x.subtitle),
          code: str(x.code),
          image: https(x.image),
          color: color(x.color, RED),
          link: parseLink(x.link),
        })),
      };
    case 'products':
      return {
        ...base,
        type: o.type,
        title: text(o.title, 'Bestsellers'),
        collection: str(o.collection),
        limit: int(o.limit, 10, 1, 50),
      };
    case 'image':
      return {
        ...base,
        type: o.type,
        image: https(o.image),
        size: o.size === 'strip' || o.size === 'square' || o.size === 'tall' ? o.size : 'wide',
        link: parseLink(o.link),
      };
    case 'text':
      return {
        ...base,
        type: o.type,
        title: str(o.title),
        body: str(o.body, '', 2000),
        align: o.align === 'center' ? 'center' : 'left',
        button: str(o.button),
        link: parseLink(o.link),
      };
    case 'video':
      return { ...base, type: o.type, title: str(o.title), image: https(o.image), url: https(o.url) };
    case 'countdown':
      return {
        ...base,
        type: o.type,
        title: str(o.title),
        endsAt: uaeTime(o.endsAt),
        color: color(o.color, RED),
        link: parseLink(o.link),
      };
    case 'tiles':
      return {
        ...base,
        type: o.type,
        title: str(o.title),
        layout: o.layout === 'grid' ? 'grid' : 'row',
        columns: readColumns(o.columns, 3),
        items: list(o.items, [], parseCard),
      };
    case 'spacer':
      return { ...base, type: o.type, height: int(o.height, 24, 8, 120), line: bool(o.line, false) };
    case 'reviews':
      return {
        ...base,
        type: o.type,
        title: str(o.title),
        url: https(o.url),
        items: list(o.items, [], (r, n) => {
          const review = { id: str(r.id) || `review-${n}`, author: str(r.author), rating: int(r.rating, 0, 0, 5), text: str(r.text, '', 1000) };
          // The app says it shows 4 and 5 star reviews.
          return review.author && review.text && review.rating >= 4 ? review : null;
        }),
      };
    default:
      // A section type from a newer Studio than this app.
      return null;
  }
}

export function parseHome(v: unknown): HomeSection[] {
  const { sections } = obj(v);
  return Array.isArray(sections) && sections.length ? list(sections, [], parseSection) : DEFAULT_SECTIONS;
}

/** Is a banner or offer showing today (UAE date)? */
export function isLive(item: Dated, now = Date.now()): boolean {
  const today = uaeDate(now);
  return item.enabled && (!item.startsAt || today >= item.startsAt) && (!item.endsAt || today <= item.endsAt);
}

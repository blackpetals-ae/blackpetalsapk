// The home screen as an ordered list of sections, edited in the App Studio under
// "App home". Must match the Studio's src/shared/homeLayout.js.

import { uaeDate } from './delivery';
import { bool, color, day, https, int, list, obj, str, text } from './parse';

export type AppLink =
  | { type: 'none' }
  | { type: 'collection'; value: string }
  | { type: 'screen'; value: string }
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

export type HomeSection = { id: string; enabled: boolean } & (
  | { type: 'announcement'; text: string; color: string; link: AppLink }
  | { type: 'slider'; autoplay: boolean; slides: Slide[] }
  | { type: 'quickActions' }
  | { type: 'categories'; title: string; source: 'auto' | 'custom'; items: CategoryCard[] }
  | { type: 'offers'; title: string; items: Offer[] }
  | { type: 'products'; title: string; collection: string; limit: number }
);

export const DEFAULT_BANNER_IMAGE =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuAwIJ8ayTBFr4UjgfZSH7KRPddwSPfYsQHjVvFD5UlQaLxgN8-1lMy7KCadMojySEfJvgPWzibR_4tAfXASf3_QJplLBokHrKvc6cffBzA9Yza4EXAJpuSg5OboAS5ar13HYp5BxOft5G6Nyz8drPs9Vb79JGX1cr6y-mQGSrfD_FFNbiN9BNxkskP3bxOxVKdU0sRwKDVkl1yjLAesa7WfU2cCyFyRifbVtHhvE4FQsS0OUr0U6ArNgld9m30igVPwRjCkp8Dbj_Y';

const RED = '#d60407';

/** What the app shows until something is published in the Studio. */
export const DEFAULT_SECTIONS: HomeSection[] = [
  {
    id: 'hero',
    type: 'slider',
    enabled: true,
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
  { id: 'quick', type: 'quickActions', enabled: true },
  { id: 'cats', type: 'categories', enabled: true, title: 'Shop by Category', source: 'auto', items: [] },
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
  '/updatelog',
];

export function parseLink(v: unknown): AppLink {
  const { type, value } = obj(v);
  if (type === 'support') return { type };
  if (type === 'collection' && str(value)) return { type, value: str(value) };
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

function parseSection(o: Record<string, unknown>, i: number): HomeSection | null {
  const base = { id: text(o.id, `section-${i}`), enabled: bool(o.enabled, true) };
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
        items: list(o.items, [], (c, n) => ({
          id: text(c.id, `cat-${n}`),
          name: str(c.name),
          subtitle: str(c.subtitle),
          image: https(c.image),
          link: parseLink(c.link),
        })),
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

// Everything else the App Studio controls under "App settings". Must match the
// Studio's src/shared/appControls.js. The defaults are what the app shows until
// something is published there.

import { DEFAULT_ALL_TAB, parseAllTab, type AllTab } from './allTab';
import { parseButtons, type ButtonLooks } from './buttons';
import { readColumns } from './columns';
import { MESSAGE_MAX } from './delivery';
import { parseLink, type AppLink } from './homeLayout';
import { bool, color, day, https, int, list, obj, str, strings, text } from './parse';

export type MenuItem = { id: string; icon: string; label: string; enabled: boolean; badge: string; link: AppLink };
export type QuickAction = {
  id: string;
  icon: string;
  label: string;
  subtitle: string;
  colors: [string, string];
  enabled: boolean;
  link: AppLink;
};
export type CollectionGroupDef = { title: string; handles: string[] };

export type AppControls = {
  store: {
    ordersOpen: boolean;
    closedMessage: string;
    daysAhead: number;
    sameDayEnabled: boolean;
    /** "HH:MM" in UAE time, or empty for no cutoff. */
    sameDayCutoff: string;
    /** "YYYY-MM-DD" dates that can't be chosen. */
    blockedDates: string[];
    checkoutNote: string;
    cartDeliveryLabel: string;
    couponsEnabled: boolean;
  };
  brand: {
    appName: string;
    headerLocation: string;
    drawerTagline: string;
    splashTagline: string;
    splashLoading: string;
    signinTagline: string;
  };
  menu: MenuItem[];
  quickActions: QuickAction[];
  collections: {
    occasionGroups: CollectionGroupDef[];
    seasonalGroups: CollectionGroupDef[];
    categoryTabs: string[];
    allTab: AllTab;
    /** Collection handle -> shorter name. */
    nameOverrides: Record<string, string>;
    /** Collections in a row on each screen that lists them. */
    columns: { all: number; occasions: number; seasonal: number };
  };
  product: {
    addOnsEnabled: boolean;
    /** Collection handles, in the order customers see them. */
    addOnsCollections: string[];
    addOnsTitle: string;
    cartAddOnsTitle: string;
    showRating: boolean;
    /** Shown when delivery is free; empty hides the delivery line under the price. */
    shippingLabel: string;
    messageEnabled: boolean;
    messageMaxLength: number;
  };
  support: {
    whatsapp: string;
    phone: string;
    email: string;
    instagram: string;
    privacyUrl: string;
    termsUrl: string;
  };
  updates: { minVersion: string; message: string; iosUrl: string; androidUrl: string };
  buttons: ButtonLooks;
  /** The top of the home page. */
  homeTop: {
    /** Color of the shop name; empty means the app's red. */
    titleColor: string;
    /** On a standard phone; scales with the screen like everything else. */
    searchHeight: number;
  };
  /** The menu that slides in; its items are in `menu`. */
  sideMenu: {
    /** Empty means the app's red. */
    color: string;
  };
};

const screen = (value: string): AppLink => ({ type: 'screen', value });
const none: AppLink = { type: 'none' };
const item = (id: string, icon: string, label: string, link: AppLink, badge = ''): MenuItem => ({
  id, icon, label, enabled: true, badge, link,
});
const action = (id: string, icon: string, label: string, colors: [string, string], link: AppLink, subtitle = ''): QuickAction => ({
  id, icon, label, subtitle, colors, enabled: true, link,
});

export const DEFAULT_CONTROLS: AppControls = {
  store: {
    ordersOpen: true,
    closedMessage: "We're not taking new orders right now. Please check back soon.",
    daysAhead: 14,
    sameDayEnabled: true,
    sameDayCutoff: '',
    blockedDates: [],
    checkoutNote: 'Final delivery fee and taxes are confirmed on the secure payment page.',
    cartDeliveryLabel: 'FREE',
    couponsEnabled: true,
  },
  brand: {
    appName: 'Black Petals Flowers',
    headerLocation: 'Dubai, UAE',
    drawerTagline: 'Fresh Flowers Delivered',
    splashTagline: 'Happiness Delivered Fresh',
    splashLoading: 'Arranging your blooms...',
    signinTagline: 'Where every bouquet tells a story',
  },
  menu: [
    item('home', 'home', 'Home', none),
    item('occasion', 'celebration', 'Shop by Occasion', screen('/collections?type=occasions'), 'NEW'),
    item('seasonal', 'ac-unit', 'Seasonal Collections', screen('/collections?type=seasonal')),
    item('categories', 'category', 'Categories', screen('/category')),
    item('cart', 'shopping-cart', 'My Cart', screen('/cart')),
    item('deals', 'local-offer', 'Flash Deals', none),
    item('orders', 'receipt-long', 'My Orders', screen('/myorders')),
    item('trackorder', 'local-shipping', 'Track my Order', screen('/trackorder')),
    item('receipt', 'receipt', 'Order Receipt', screen('/orderreceipt')),
    item('wishlist', 'favorite-border', 'Wishlist', screen('/wishlist')),
    item('settings', 'settings', 'Settings', none),
    item('help', 'help-outline', 'Help & Support', { type: 'support' }),
  ],
  quickActions: [
    action('custom', 'auto-awesome', 'Custom Bouquet', ['#d60407', '#ef4a4c'], none, 'Coming soon...'),
    action('sameday', 'local-shipping', 'Same Day Delivery', ['#7e22ce', '#c084fc'], none),
    action('deals', 'percent', 'Flash Deals', ['#ea580c', '#fb923c'], none),
    action('occasion', 'event', 'By Occasion', ['#16a34a', '#4ade80'], screen('/collections?type=occasions')),
    action('seasonal', 'ac-unit', 'Seasonal', ['#0284c7', '#38bdf8'], screen('/collections?type=seasonal')),
  ],
  // The groups mirror the dropdowns on the website. Collections that don't exist in
  // Shopify are skipped.
  collections: {
    occasionGroups: [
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
    ],
    seasonalGroups: [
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
    ],
    categoryTabs: [
      '100-roses', '500-roses', 'preserved-roses', 'lily-bouquets',
      'sunflower-bouquets', 'tulip-bouquets', 'hydrangea-bouquets',
      'luxury-bouquet', 'balloons', 'plants',
    ],
    allTab: DEFAULT_ALL_TAB,
    nameOverrides: {
      'ramadan-bouquet': 'Ramadan Collection',
      'eid-al-fitr-collection': 'Eid Al Fitr',
      'eid-al-adha-collection': 'Eid Al Adha',
      'new-year-collection': 'New Year Collection',
      'teachers-day-collection': "Teacher's Day",
      'graduation-collection': 'Graduation',
      'miss-you-collection': 'Miss You',
    },
    columns: { all: 2, occasions: 2, seasonal: 2 },
  },
  product: {
    addOnsEnabled: true,
    addOnsCollections: ['balloons'],
    addOnsTitle: 'ADD-ONS',
    cartAddOnsTitle: 'Complete Your Bouquet',
    showRating: true,
    shippingLabel: 'FREE DELIVERY',
    messageEnabled: true,
    messageMaxLength: MESSAGE_MAX,
  },
  support: {
    whatsapp: '',
    phone: '',
    email: '',
    instagram: '',
    privacyUrl: 'https://blackpetals.ae/policies/privacy-policy',
    termsUrl: '',
  },
  updates: {
    minVersion: '',
    message: 'A new version of Black Petals is available. Please update to keep ordering.',
    iosUrl: '',
    androidUrl: '',
  },
  buttons: parseButtons(null),
  homeTop: { titleColor: '', searchHeight: 56 },
  sideMenu: { color: '' },
};

// The Studio saves every setting at once, including ones nobody touched. These two of
// its starting values disagree with the website, so they count as "not set".
const STUDIO_MESSAGE_MAX = 250;
const STUDIO_SHIPPING_LABEL = 'FREE SHIPPING';

const groups = (v: unknown, fallback: CollectionGroupDef[]) =>
  list(v, fallback, g => (str(g.title) ? { title: str(g.title), handles: strings(g.handles) } : null));

// Settings published before several collections could be chosen only have `addOnsCollection`.
const addOnsCollections = (product: Record<string, unknown>, fallback: string[]): string[] => {
  const several = strings(product.addOnsCollections);
  if (several.length) return several;
  const one = str(product.addOnsCollection);
  return one ? [one] : fallback;
};

export function parseControls(saved: Record<string, unknown>): AppControls {
  const d = DEFAULT_CONTROLS;
  const store = obj(saved.store);
  const brand = obj(saved.brand);
  const collections = obj(saved.collections);
  const product = obj(saved.product);
  const support = obj(saved.support);
  const updates = obj(saved.updates);
  const homeTop = obj(saved.homeTop);

  const overrides = collections.nameOverrides;
  const columns = obj(collections.columns);
  const cutoff = str(store.sameDayCutoff);
  const minVersion = str(updates.minVersion);

  return {
    store: {
      ordersOpen: bool(store.ordersOpen, d.store.ordersOpen),
      closedMessage: text(store.closedMessage, d.store.closedMessage),
      daysAhead: int(store.daysAhead, d.store.daysAhead, 1, 60),
      sameDayEnabled: bool(store.sameDayEnabled, d.store.sameDayEnabled),
      sameDayCutoff: /^([01]\d|2[0-3]):[0-5]\d$/.test(cutoff) ? cutoff : '',
      blockedDates: list(store.blockedDates, [], b => day(b.date) || null),
      checkoutNote: str(store.checkoutNote, d.store.checkoutNote),
      cartDeliveryLabel: text(store.cartDeliveryLabel, d.store.cartDeliveryLabel),
      couponsEnabled: bool(store.couponsEnabled, d.store.couponsEnabled),
    },
    brand: {
      appName: text(brand.appName, d.brand.appName),
      headerLocation: str(brand.headerLocation, d.brand.headerLocation),
      drawerTagline: str(brand.drawerTagline, d.brand.drawerTagline),
      splashTagline: str(brand.splashTagline, d.brand.splashTagline),
      splashLoading: str(brand.splashLoading, d.brand.splashLoading),
      signinTagline: str(brand.signinTagline, d.brand.signinTagline),
    },
    menu: list(saved.menu, d.menu, (m, i) => ({
      id: text(m.id, `menu-${i}`),
      icon: str(m.icon),
      label: str(m.label),
      enabled: bool(m.enabled, true),
      badge: str(m.badge),
      // Saved without a link from before the app had this screen.
      link: m.id === 'wishlist' && obj(m.link).type === 'none' ? screen('/wishlist') : parseLink(m.link),
    })),
    quickActions: list(saved.quickActions, d.quickActions, (q, i) => {
      const [from, to] = Array.isArray(q.colors) ? q.colors : [];
      return {
        id: text(q.id, `quick-${i}`),
        icon: str(q.icon),
        label: str(q.label),
        subtitle: str(q.subtitle),
        colors: [color(from, '#d60407'), color(to, '#ef4a4c')],
        enabled: bool(q.enabled, true),
        link: parseLink(q.link),
      };
    }),
    collections: {
      occasionGroups: groups(collections.occasionGroups, d.collections.occasionGroups),
      seasonalGroups: groups(collections.seasonalGroups, d.collections.seasonalGroups),
      categoryTabs: Array.isArray(collections.categoryTabs) ? strings(collections.categoryTabs) : d.collections.categoryTabs,
      allTab: parseAllTab(collections.allTab),
      nameOverrides:
        overrides && typeof overrides === 'object'
          ? Object.fromEntries(Object.entries(obj(overrides)).map(([k, v]) => [k, str(v)]).filter(([, v]) => v))
          : d.collections.nameOverrides,
      columns: {
        all: readColumns(columns.all, d.collections.columns.all),
        occasions: readColumns(columns.occasions, d.collections.columns.occasions),
        seasonal: readColumns(columns.seasonal, d.collections.columns.seasonal),
      },
    },
    product: {
      addOnsEnabled: bool(product.addOnsEnabled, d.product.addOnsEnabled),
      addOnsCollections: addOnsCollections(product, d.product.addOnsCollections),
      addOnsTitle: text(product.addOnsTitle, d.product.addOnsTitle),
      cartAddOnsTitle: text(product.cartAddOnsTitle, d.product.cartAddOnsTitle),
      showRating: bool(product.showRating, d.product.showRating),
      shippingLabel:
        product.shippingLabel === STUDIO_SHIPPING_LABEL
          ? d.product.shippingLabel
          : str(product.shippingLabel, d.product.shippingLabel),
      messageEnabled: bool(product.messageEnabled, d.product.messageEnabled),
      messageMaxLength:
        product.messageMaxLength === STUDIO_MESSAGE_MAX
          ? d.product.messageMaxLength
          : int(product.messageMaxLength, d.product.messageMaxLength, 20, 1000),
    },
    support: {
      whatsapp: str(support.whatsapp).replace(/\D/g, ''),
      phone: str(support.phone).replace(/[^\d+]/g, ''),
      email: str(support.email),
      instagram: str(support.instagram).replace(/^@/, ''),
      privacyUrl: https(support.privacyUrl, d.support.privacyUrl),
      termsUrl: https(support.termsUrl),
    },
    updates: {
      minVersion: /^\d+\.\d+\.\d+$/.test(minVersion) ? minVersion : '',
      message: text(updates.message, d.updates.message),
      iosUrl: https(updates.iosUrl),
      androidUrl: https(updates.androidUrl),
    },
    buttons: parseButtons(saved.buttons),
    homeTop: {
      titleColor: color(homeTop.titleColor, d.homeTop.titleColor),
      searchHeight: int(homeTop.searchHeight, d.homeTop.searchHeight, 40, 72),
    },
    sideMenu: { color: color(obj(saved.sideMenu).color, d.sideMenu.color) },
  };
}

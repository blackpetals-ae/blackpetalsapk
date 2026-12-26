// Delivery rules shared by the product page, cart and checkout. They mirror the
// website's product form (theme snippet add-to-cart-button.liquid), so the shop
// team reads app orders exactly like website orders. If the website's slots or
// pickup shops change, change them here too. The App Studio can override some of
// them (see lib/appConfig.ts).

export type DeliveryType = 'Delivery' | 'Pickup';

/** Same limit as the website's message card. */
export const MESSAGE_MAX = 200;

// ---- Pickup shops ----------------------------------------------------------

/**
 * `name` is the website's exact wording; `locationId` is the Shopify location it belongs
 * to. `branchId` and `studioName` are the shop's id and starting name in the App Studio.
 */
export const PICKUP_SHOPS = [
  { name: 'Black Petals Liwan', locationId: 'gid://shopify/Location/67445948474', branchId: 'liwan', studioName: 'Liwan Shop' },
  { name: 'Black Petals DIP', locationId: 'gid://shopify/Location/68256038970', branchId: 'dip', studioName: 'DIP Shop' },
  { name: 'Black Petals Al Wasl', locationId: 'gid://shopify/Location/66461007930', branchId: 'al-wasl', studioName: 'Al Wasl Shop' },
  { name: 'Black Petals Sharjah', locationId: 'gid://shopify/Location/67446112314', branchId: 'sharjah', studioName: 'Sharjah Shop' },
  { name: 'Black Petals Abu Dhabi', locationId: 'gid://shopify/Location/68256202810', branchId: 'abu-dhabi', studioName: 'Abu Dhabi Shop' },
  { name: 'Black Petal Al Ain', locationId: 'gid://shopify/Location/68256268346', branchId: 'al-ain', studioName: 'Al Ain Shop' },
];

// ---- Emirates --------------------------------------------------------------

// Shopify identifies an emirate by code, not by name.
const EMIRATE_CODES: Record<string, string> = {
  Dubai: 'DU',
  'Abu Dhabi': 'AZ',
  Sharjah: 'SH',
  Ajman: 'AJ',
  'Umm Al Quwain': 'UQ',
  'Ras Al Khaimah': 'RK',
  Fujairah: 'FU',
};
export const EMIRATES = Object.keys(EMIRATE_CODES);

/** Accepts an emirate name or a code; undefined when it is neither. */
export function emirateCode(value?: string): string | undefined {
  const v = (value ?? '').trim();
  if (EMIRATE_CODES[v]) return EMIRATE_CODES[v];
  const upper = v.toUpperCase();
  return Object.values(EMIRATE_CODES).includes(upper) ? upper : undefined;
}

// ---- Phone numbers ---------------------------------------------------------

/**
 * Shopify only accepts international numbers (+9715XXXXXXXX). Turns the ways people
 * type a UAE number into that format, keeps other countries' numbers written with
 * their country code, and returns null when the number can't be right.
 */
export function normalizePhone(input: string): string | null {
  let v = input.replace(/[^\d+]/g, '');
  if (v.startsWith('00')) v = '+' + v.slice(2);
  if (v.startsWith('971')) v = '+' + v;
  if (v.startsWith('+') && !v.startsWith('+971')) return /^\+[1-9]\d{7,14}$/.test(v) ? v : null;
  const national = v.replace(/^\+971/, '').replace(/^0/, '');
  // Mobiles are 5X + 7 digits, landlines are a one-digit area code + 7 digits.
  return /^(5\d{8}|[2-4679]\d{7})$/.test(national) ? `+971${national}` : null;
}

// ---- Dates and time slots --------------------------------------------------

// The UAE is UTC+4 all year. Shifting by that and reading the UTC fields gives UAE
// wall-clock time whatever timezone the phone is set to.
const UAE_OFFSET_MS = 4 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Start and end hour of each slot, on the chosen date. Shops are open 8 AM to 3 AM.
const SLOT_HOURS = [
  [0, 2],
  [2, 3],
  [8, 10],
  [10, 12],
  [12, 14],
  [14, 16],
  [16, 18],
  [18, 20],
  [20, 22],
  [22, 24],
];

const hourLabel = (h: number) => `${h % 12 || 12}:00 ${h % 24 >= 12 ? 'PM' : 'AM'}`;

/** Today's date in the UAE, as "YYYY-MM-DD". */
export const uaeDate = (now = Date.now()) => new Date(now + UAE_OFFSET_MS).toISOString().slice(0, 10);

/** Start hour of a slot typed in the App Studio, like "9 AM – 1 PM" or "14:00 - 16:00". */
function startHour(slot: string): number | null {
  const m = slot.match(/^\s*(\d{1,2})(?::(\d{2}))?\s*([ap]m)?/i);
  if (!m || Number(m[1]) > 23) return null;
  const minutes = Number(m[2] ?? 0) / 60;
  if (m[3]) return (Number(m[1]) % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0) + minutes;
  // "9 – 11 AM" doesn't say which half of the day it starts in.
  return m[2] && !/[ap]m/i.test(slot) ? Number(m[1]) + minutes : null;
}

/**
 * Slots still open for a "YYYY-MM-DD" date: the website's, in its wording, unless
 * `custom` ones were set in the App Studio. For today the slot must start at least one
 * hour from now, counted from the start of the hour.
 */
export function slotsFor(date: string, custom: string[] | null = null, now = Date.now()): string[] {
  const midnight = Date.parse(`${date}T00:00:00Z`);
  const earliest = Math.floor((now + UAE_OFFSET_MS) / HOUR_MS) * HOUR_MS + HOUR_MS;
  if (custom) {
    return custom.filter(slot => {
      const start = startHour(slot);
      return start === null || midnight + start * HOUR_MS >= earliest;
    });
  }
  const nextDay = WEEKDAYS[new Date(midnight + DAY_MS).getUTCDay()];
  return SLOT_HOURS.filter(([start]) => midnight + start * HOUR_MS >= earliest).map(
    ([start, end]) => `${hourLabel(start)} - ${hourLabel(end)}${end === 24 ? ` (${nextDay})` : ''}`,
  );
}

export type DeliveryDay = { value: string; label: string; sub: string };

export type DayRules = {
  daysAhead: number;
  sameDayEnabled: boolean;
  /** "HH:MM" in UAE time after which today can't be chosen, or empty. */
  sameDayCutoff: string;
  blockedDates: string[];
};

/**
 * The days a customer can choose, starting from today in the UAE. Empty when the rules
 * leave none.
 */
export function deliveryDays(rules: DayRules, slots: string[] | null = null, now = Date.now()): DeliveryDay[] {
  const today = Math.floor((now + UAE_OFFSET_MS) / DAY_MS) * DAY_MS;
  const time = new Date(now + UAE_OFFSET_MS).toISOString().slice(11, 16);
  const sameDay = rules.sameDayEnabled && (!rules.sameDayCutoff || time < rules.sameDayCutoff);
  const days: DeliveryDay[] = [];
  for (let i = sameDay ? 0 : 1; i < rules.daysAhead; i++) {
    const d = new Date(today + i * DAY_MS);
    const value = d.toISOString().slice(0, 10);
    if (rules.blockedDates.includes(value) || !slotsFor(value, slots, now).length) continue;
    days.push({
      value,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : WEEKDAYS[d.getUTCDay()],
      sub: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`,
    });
  }
  return days;
}

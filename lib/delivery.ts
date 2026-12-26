// Delivery rules shared by the product page, cart and checkout. They mirror the
// website's product form (theme snippet add-to-cart-button.liquid), so the shop
// team reads app orders exactly like website orders. If the website's slots or
// pickup shops change, change them here too.

export type DeliveryType = 'Delivery' | 'Pickup';

/** Same limit as the website's message card. */
export const MESSAGE_MAX = 200;

// ---- Pickup shops ----------------------------------------------------------

/** `name` is the website's exact wording; `locationId` is the Shopify location it belongs to. */
export const PICKUP_SHOPS = [
  { name: 'Black Petals Liwan', locationId: 'gid://shopify/Location/67445948474' },
  { name: 'Black Petals DIP', locationId: 'gid://shopify/Location/68256038970' },
  { name: 'Black Petals Al Wasl', locationId: 'gid://shopify/Location/66461007930' },
  { name: 'Black Petals Sharjah', locationId: 'gid://shopify/Location/67446112314' },
  { name: 'Black Petals Abu Dhabi', locationId: 'gid://shopify/Location/68256202810' },
  { name: 'Black Petal Al Ain', locationId: 'gid://shopify/Location/68256268346' },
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

/**
 * Slots still open for a "YYYY-MM-DD" date, in the website's wording. For today the
 * slot must start at least one hour from now, counted from the start of the hour.
 */
export function slotsFor(date: string, now = Date.now()): string[] {
  const midnight = Date.parse(`${date}T00:00:00Z`);
  const earliest = Math.floor((now + UAE_OFFSET_MS) / HOUR_MS) * HOUR_MS + HOUR_MS;
  const nextDay = WEEKDAYS[new Date(midnight + DAY_MS).getUTCDay()];
  return SLOT_HOURS.filter(([start]) => midnight + start * HOUR_MS >= earliest).map(
    ([start, end]) => `${hourLabel(start)} - ${hourLabel(end)}${end === 24 ? ` (${nextDay})` : ''}`,
  );
}

export type DeliveryDay = { value: string; label: string; sub: string };

/** The next `count` days that still have an open slot, starting from today in the UAE. */
export function deliveryDays(count: number, now = Date.now()): DeliveryDay[] {
  const today = Math.floor((now + UAE_OFFSET_MS) / DAY_MS) * DAY_MS;
  const days: DeliveryDay[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(today + i * DAY_MS);
    const value = d.toISOString().slice(0, 10);
    if (!slotsFor(value, now).length) continue;
    days.push({
      value,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : WEEKDAYS[d.getUTCDay()],
      sub: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`,
    });
  }
  return days;
}

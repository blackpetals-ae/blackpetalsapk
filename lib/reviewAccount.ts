// A sample account for Google Play's reviewers. Google needs a sign-in that works any
// number of times, and Shopify only sends one-time codes by email. The code opens this
// made-up customer, kept on the phone: no real customer's data and no access to Shopify
// accounts. So it doesn't matter that anyone can read the code here.

import type { Address, Customer, OrderSummary } from './account';
import type { Tokens } from './customerAuth';

const REVIEW_CODE = 'PETALS-REVIEW';
const TOKEN = 'review-account';

export const isReviewCode = (code: string) => code.trim().toUpperCase() === REVIEW_CODE;
export const isReviewToken = (token: string) => token === TOKEN;

export const REVIEW_TOKENS: Tokens = {
  accessToken: TOKEN,
  refreshToken: '',
  idToken: '',
  expiresAt: Number.MAX_SAFE_INTEGER,
};

// The name tells the shop team what it is, should a reviewer ever place an order.
const FIRST_NAME = 'Google Play';
const LAST_NAME = 'Review';
const PHONE = '+971501234567';

let nextId = 2;
let addresses: Address[] = [
  {
    id: 'review-address-1',
    firstName: FIRST_NAME,
    lastName: LAST_NAME,
    phone: PHONE,
    address1: 'Sample Building, Al Wasl Road',
    address2: 'Apartment 1',
    city: 'Dubai',
    province: 'Dubai',
    zip: '',
    country: 'United Arab Emirates',
  },
];
let defaultAddressId: string | null = 'review-address-1';

export const reviewCustomer = (): Customer => ({
  id: 'review-customer',
  firstName: FIRST_NAME,
  lastName: LAST_NAME,
  email: 'review@example.com',
  phone: PHONE,
  defaultAddressId,
  addresses,
});

export function saveReviewAddress(address: Address, makeDefault: boolean): string {
  const id = address.id ?? `review-address-${nextId++}`;
  addresses = [...addresses.filter(a => a.id !== id), { ...address, id }];
  if (makeDefault) defaultAddressId = id;
  return id;
}

export function deleteReviewAddress(id: string) {
  addresses = addresses.filter(a => a.id !== id);
  if (defaultAddressId === id) defaultAddressId = addresses[0]?.id ?? null;
}

export function reviewOrders(): OrderSummary[] {
  const order = (name: string, daysAgo: number, title: string, total: number, fulfillmentStatus: string): OrderSummary => {
    const day = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
    return {
      id: `review-order-${name}`,
      name,
      processedAt: day,
      financialStatus: 'PAID',
      fulfillmentStatus,
      statusUrl: '',
      total,
      currency: 'AED',
      attributes: { 'Delivery Type': 'Delivery', 'Delivery Date': day.slice(0, 10) },
      shippingAddress: 'Sample Building, Al Wasl Road, Dubai',
      items: [{ title, quantity: 1, image: '' }],
      tracking: [],
    };
  };
  return [
    order('#SAMPLE-2', 0, 'Sample rose bouquet', 199, 'UNFULFILLED'),
    order('#SAMPLE-1', 12, 'Sample tulip bouquet', 249, 'FULFILLED'),
  ];
}

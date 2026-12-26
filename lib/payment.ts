// Opens Shopify's payment page and works out afterwards whether an order was placed.

import { AppState, Linking, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { getOrders } from './account';

/** A payment page that was opened and has not been matched to an order yet. */
export type PendingPayment = {
  customerId?: string;
  checkoutUrl: string;
  startedAt: number;
  /** Orders that existed before; null when they could not be read. */
  knownOrderIds: string[] | null;
};

// Kept outside the screen so leaving and reopening checkout doesn't forget it.
let pending: PendingPayment | null = null;
export const getPendingPayment = (customerId?: string) => (pending?.customerId === customerId ? pending : null);
export const setPendingPayment = (p: PendingPayment | null) => {
  pending = p;
};

/** Resolves once the customer is back in the app, not when the page has opened. */
export async function openPaymentPage(url: string): Promise<void> {
  let left = false;
  let onReturn = () => {};
  const returned = new Promise<void>(resolve => {
    onReturn = resolve;
  });
  const sub = AppState.addEventListener('change', state => {
    if (state === 'background') left = true;
    else if (state === 'active' && left) onReturn();
  });
  try {
    let waitForReturn = true;
    try {
      // iOS resolves when the page is closed. Android resolves as soon as it opens.
      const result = await WebBrowser.openBrowserAsync(url);
      waitForReturn = result.type === WebBrowser.WebBrowserResultType.OPENED;
    } catch {
      await Linking.openURL(url);
    }
    if (waitForReturn && Platform.OS !== 'web') await returned;
  } finally {
    sub.remove();
  }
}

// An order can take a few seconds to reach the customer's account after payment.
const CHECK_DELAYS_MS = [0, 2000, 3000, 5000, 5000, 5000];
// Only used when the earlier orders are unknown; allows for a phone clock that is off.
const CLOCK_TOLERANCE_MS = 10 * 60 * 1000;

/**
 * True when a new order is found. False means "no order seen yet", which is not proof
 * that nothing was paid, so never tell the customer the payment failed.
 */
export async function findNewOrder(
  payment: PendingPayment,
  getToken: () => Promise<string | null>,
  delays = CHECK_DELAYS_MS,
): Promise<boolean> {
  for (const delay of delays) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    try {
      const token = await getToken();
      if (!token) return false;
      const orders = await getOrders(token);
      const { knownOrderIds, startedAt } = payment;
      const isNew = knownOrderIds
        ? orders.some(o => !knownOrderIds.includes(o.id))
        : orders.some(o => new Date(o.processedAt).getTime() >= startedAt - CLOCK_TOLERANCE_MS);
      if (isNew) return true;
    } catch {
      // Offline or a server hiccup: the next attempt may work.
    }
  }
  return false;
}

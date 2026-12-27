// Opens Shopify's payment page and works out afterwards whether an order was placed.
// The page is a panel over the app where the app version has it (see lib/checkoutKit.ts),
// and the browser everywhere else.

import { AppState, Linking, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { getOrders, type OrderSummary } from './account';
import { openCheckoutPanel, type PanelResult } from './checkoutKit';
import type { DeliveryType } from './delivery';

/** A payment page that was opened and has not been matched to an order yet. */
export type PendingPayment = {
  customerId?: string;
  checkoutUrl: string;
  startedAt: number;
  /** Orders that existed before; null when they could not be read. */
  knownOrderIds: string[] | null;
  /** What was chosen, for the thank-you screen. */
  delivery: { type: DeliveryType; date: string; time: string; place: string };
};

// Kept outside the screen so leaving and reopening checkout doesn't forget it.
let pending: PendingPayment | null = null;
export const getPendingPayment = (customerId?: string) => (pending?.customerId === customerId ? pending : null);
export const setPendingPayment = (p: PendingPayment | null) => {
  pending = p;
};

/**
 * Shows the payment page and resolves once the customer is back. `unknown` means the
 * browser was used, which doesn't say whether an order was placed.
 */
export async function openPaymentPage(
  url: string,
  title: string,
): Promise<Exclude<PanelResult, { outcome: 'use-browser' }> | { outcome: 'unknown' }> {
  const result = await openCheckoutPanel(url, title);
  if (result && result.outcome !== 'use-browser') return result;
  await openInBrowser(url);
  return { outcome: 'unknown' };
}

/** Resolves once the customer is back in the app, not when the page has opened. */
async function openInBrowser(url: string): Promise<void> {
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
/** For when the panel closed without confirming an order, so one is unlikely. */
export const SHORT_CHECK_DELAYS_MS = [0, 2000];
// Only used when the earlier orders are unknown; allows for a phone clock that is off.
const CLOCK_TOLERANCE_MS = 10 * 60 * 1000;

/**
 * The new order, once there is one. Null means "no order seen yet", which is not proof
 * that nothing was paid, so never tell the customer the payment failed.
 */
export async function findNewOrder(
  payment: PendingPayment,
  getToken: () => Promise<string | null>,
  delays = CHECK_DELAYS_MS,
): Promise<OrderSummary | null> {
  for (const delay of delays) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    try {
      const token = await getToken();
      if (!token) return null;
      const orders = await getOrders(token);
      const { knownOrderIds, startedAt } = payment;
      const order = orders.find(o =>
        knownOrderIds ? !knownOrderIds.includes(o.id) : new Date(o.processedAt).getTime() >= startedAt - CLOCK_TOLERANCE_MS,
      );
      if (order) return order;
    } catch {
      // Offline or a server hiccup: the next attempt may work.
    }
  }
  return null;
}

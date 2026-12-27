// Shopify's Checkout Kit: the payment page as a panel over the app. App versions
// installed before it was added don't have the native part, so there
// `openCheckoutPanel` gives null and the payment page opens in the browser instead.

import { Platform, TurboModuleRegistry } from 'react-native';

type Kit = typeof import('@shopify/checkout-kit-react-native');
type Checkout = InstanceType<Kit['ShopifyCheckout']>;

export type PanelResult =
  /** Shopify confirmed the order. */
  | { outcome: 'placed'; orderName: string }
  /** The customer closed the panel, or it stopped, with no order confirmed. */
  | { outcome: 'closed' }
  /** The page never opened, so nothing can have been paid in it. */
  | { outcome: 'not-loaded' }
  /** The panel can't be used for this order; the browser may still work. */
  | { outcome: 'use-browser' };

// Leaves Shopify's own confirmation on screen for a moment, so the page can finish
// (it also reports the sale to the store's analytics) before the app's thank-you.
const CONFIRMATION_MS = 1500;

let loaded: { kit: Kit; checkout: Checkout } | null = null;

function load() {
  if (loaded) return loaded;
  // The package throws while loading when the native part is missing, so look first.
  if (Platform.OS === 'web' || !TurboModuleRegistry.get('ShopifyCheckoutKit')) return null;
  try {
    const kit: Kit = require('@shopify/checkout-kit-react-native');
    loaded = { kit, checkout: new kit.ShopifyCheckout() };
    return loaded;
  } catch {
    return null;
  }
}

/** Shows the payment page and resolves once it has closed. Null when this app version can't. */
export async function openCheckoutPanel(url: string, title: string): Promise<PanelResult | null> {
  const found = load();
  if (!found) return null;
  const { kit, checkout } = found;

  const colors = {
    headerBackgroundColor: '#ffffff',
    headerTitleColor: '#1c0d15',
    closeIconTintColor: '#1c0d15',
    progressIndicatorColor: '#d60407',
    webViewBackgroundColor: '#ffffff',
  };
  try {
    await checkout.setConfig({
      title,
      telemetry: false,
      appearance: { type: kit.CheckoutAppearanceType.storefront, colors: { ios: colors, android: colors } },
    });
  } catch {
    // Only the look is affected.
  }

  const { CheckoutErrorCode: Code } = kit;
  const browserMayWork = [
    Code.webViewNotSupported,
    Code.sdkError,
    Code.unknown,
    Code.customerAccountRequired,
    Code.storefrontPasswordRequired,
  ];

  return new Promise(resolve => {
    let started = false;
    let placed: PanelResult | null = null;
    let failed: PanelResult | null = null;
    try {
      checkout.present(url, {
        onStart: () => {
          started = true;
        },
        onComplete: event => {
          if (placed) return;
          const label: unknown = event.checkout.order?.label;
          const result: PanelResult = { outcome: 'placed', orderName: typeof label === 'string' ? label : '' };
          placed = result;
          setTimeout(() => {
            // Closing it from here doesn't call onDismiss. After onDismiss this does nothing.
            checkout.dismiss();
            resolve(result);
          }, CONFIRMATION_MS);
        },
        onFail: ({ error }) => {
          if (browserMayWork.includes(error.code)) failed = { outcome: 'use-browser' };
          else if (!started && (error.code === Code.networkError || error.code === Code.httpError)) failed = { outcome: 'not-loaded' };
        },
        // Runs however the panel closed. An order that was confirmed stays confirmed.
        onDismiss: () => resolve(placed ?? failed ?? { outcome: 'closed' }),
      });
    } catch {
      resolve({ outcome: 'use-browser' });
    }
  });
}

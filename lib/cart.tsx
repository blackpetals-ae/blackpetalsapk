// Shared cart state for Bloomify.
//
// Prices flow straight through from the Shopify Storefront API — nothing in
// this file invents an amount. Every line item carries the currency code that
// Shopify returned for that product so the UI can never mislabel it.

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export type CartAddOn = {
  id: string;
  name: string;
  price: number;
};

export type CartItem = {
  /** Unique per (product, size, add-on) combination. */
  lineId: string;
  productId: string;
  name: string;
  image: string;
  /** Unit price of the product itself, as returned by Shopify. */
  price: number;
  currency: string;
  size: string;
  addOns: CartAddOn[];
  quantity: number;
};

type CartContextValue = {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'lineId'>) => void;
  removeItem: (lineId: string) => void;
  updateQuantity: (lineId: string, delta: number) => void;
  clear: () => void;
  /** Per-unit price including selected add-ons. */
  lineUnitPrice: (item: CartItem) => number;
  /** lineUnitPrice * quantity. */
  lineTotal: (item: CartItem) => number;
  subtotal: number;
  itemCount: number;
  /** Currency of the items in the cart; falls back to AED when empty. */
  currency: string;
};

const CartContext = createContext<CartContextValue | null>(null);

function makeLineId(productId: string, size: string, addOns: CartAddOn[]): string {
  const addOnKey = addOns.map((a) => a.id).sort().join('-');
  return `${productId}::${size}::${addOnKey}`;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  const addItem = useCallback((item: Omit<CartItem, 'lineId'>) => {
    const lineId = makeLineId(item.productId, item.size, item.addOns);
    setItems((prev) => {
      const existing = prev.find((i) => i.lineId === lineId);
      if (existing) {
        return prev.map((i) =>
          i.lineId === lineId ? { ...i, quantity: i.quantity + item.quantity } : i,
        );
      }
      return [...prev, { ...item, lineId }];
    });
  }, []);

  const removeItem = useCallback((lineId: string) => {
    setItems((prev) => prev.filter((i) => i.lineId !== lineId));
  }, []);

  const updateQuantity = useCallback((lineId: string, delta: number) => {
    setItems((prev) =>
      prev.map((i) =>
        i.lineId === lineId ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i,
      ),
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const lineUnitPrice = useCallback(
    (item: CartItem) => item.price + item.addOns.reduce((sum, a) => sum + a.price, 0),
    [],
  );

  const lineTotal = useCallback(
    (item: CartItem) => lineUnitPrice(item) * item.quantity,
    [lineUnitPrice],
  );

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + lineTotal(i), 0),
    [items, lineTotal],
  );

  const itemCount = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items],
  );

  const currency = items[0]?.currency ?? 'AED';

  const value = useMemo(
    () => ({
      items, addItem, removeItem, updateQuantity, clear,
      lineUnitPrice, lineTotal, subtotal, itemCount, currency,
    }),
    [items, addItem, removeItem, updateQuantity, clear, lineUnitPrice, lineTotal, subtotal, itemCount, currency],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}

// The products a customer marked with the heart. Kept on the phone, newest first.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getItem, setItem } from './storage';

type WishlistValue = {
  /** Shopify product ids. */
  ids: string[];
  ready: boolean;
  has: (productId: string) => boolean;
  toggle: (productId: string) => void;
};

const KEY = 'bp_wishlist';
const PREFIX = 'gid://shopify/Product/';
// The phone's secure storage takes about 2,000 characters, so only the number of each id is kept.
const MAX = 120;

const WishlistContext = createContext<WishlistValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    getItem(KEY).then(saved => {
      if (saved) {
        const before = saved.split(',').map(n => PREFIX + n);
        // Hearts tapped while this was loading come first.
        setIds(now => [...new Set([...now, ...before])].slice(0, MAX));
      }
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (ready) setItem(KEY, ids.map(id => id.replace(PREFIX, '')).join(','));
  }, [ids, ready]);

  const toggle = useCallback((productId: string) => {
    if (!productId) return;
    setIds(now => (now.includes(productId) ? now.filter(id => id !== productId) : [productId, ...now].slice(0, MAX)));
  }, []);

  const value = useMemo(() => ({ ids, ready, has: (id: string) => ids.includes(id), toggle }), [ids, ready, toggle]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within a WishlistProvider');
  return ctx;
}

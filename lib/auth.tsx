import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getItem, removeItem, setItem } from './storage';
import { getCustomer, type Customer } from './account';
import { loginWithShopify, logoutFromShopify, refreshTokens, type Tokens } from './customerAuth';

const KEY = 'bp_customer_session';

type AuthValue = {
  ready: boolean;
  token: string | null; // Customer Account API access token
  customer: Customer | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [tokens, setTokens] = useState<Tokens | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const tokensRef = useRef<Tokens | null>(null);

  const start = useCallback(async (t: Tokens) => {
    const c = await getCustomer(t.accessToken);
    if (!c) throw new Error('Session expired');
    tokensRef.current = t;
    setTokens(t);
    setCustomer(c);
    await setItem(KEY, JSON.stringify(t));
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const raw = await getItem(KEY);
        if (raw) {
          let t: Tokens = JSON.parse(raw);
          if (t.expiresAt < Date.now()) t = await refreshTokens(t.refreshToken);
          await start(t);
        }
      } catch {
        await removeItem(KEY);
      } finally {
        setReady(true);
      }
    })();
  }, [start]);

  const signIn = useCallback(async () => {
    await start(await loginWithShopify());
  }, [start]);

  const signOut = useCallback(async () => {
    const idToken = tokensRef.current?.idToken ?? '';
    await removeItem(KEY);
    tokensRef.current = null;
    setTokens(null);
    setCustomer(null);
    await logoutFromShopify(idToken);
  }, []);

  const refresh = useCallback(async () => {
    let t = tokensRef.current;
    if (!t) return;
    if (t.expiresAt < Date.now()) t = await refreshTokens(t.refreshToken);
    await start(t);
  }, [start]);

  const value = useMemo(
    () => ({ ready, token: tokens?.accessToken ?? null, customer, signIn, signOut, refresh }),
    [ready, tokens, customer, signIn, signOut, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

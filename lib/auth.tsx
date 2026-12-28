import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getItem, removeItem, setItem } from './storage';
import { getCustomer, type Customer } from './account';
import { loginWithShopify, logoutFromShopify, refreshTokens, type Tokens } from './customerAuth';
import { REVIEW_TOKENS, isReviewCode } from './reviewAccount';

const KEY = 'bp_customer_session';

type AuthValue = {
  ready: boolean;
  token: string | null; // Customer Account API access token
  customer: Customer | null;
  signIn: () => Promise<void>;
  /** Opens the sample account for Google's reviewers. Throws when the code is wrong. */
  signInForReview: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  /** A valid access token, renewed first if it has expired. Null when signed out. */
  getToken: () => Promise<string | null>;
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

  const signInForReview = useCallback(
    async (code: string) => {
      if (!isReviewCode(code)) throw new Error('That code is not right.');
      await start(REVIEW_TOKENS);
    },
    [start],
  );

  const signOut = useCallback(async () => {
    const idToken = tokensRef.current?.idToken ?? '';
    await removeItem(KEY);
    tokensRef.current = null;
    setTokens(null);
    setCustomer(null);
    await logoutFromShopify(idToken);
  }, []);

  // A refresh token works once, so simultaneous callers share one renewal.
  const renewing = useRef<Promise<Tokens> | null>(null);
  const validTokens = useCallback(async (): Promise<Tokens | null> => {
    const current = tokensRef.current;
    if (!current || current.expiresAt >= Date.now()) return current;
    renewing.current ??= (async () => {
      const t = await refreshTokens(current.refreshToken);
      // Signed out while renewing: don't bring the session back.
      if (tokensRef.current !== current) return t;
      tokensRef.current = t;
      setTokens(t);
      await setItem(KEY, JSON.stringify(t));
      return t;
    })().finally(() => {
      renewing.current = null;
    });
    await renewing.current;
    return tokensRef.current;
  }, []);

  const getToken = useCallback(async () => (await validTokens())?.accessToken ?? null, [validTokens]);

  const refresh = useCallback(async () => {
    const t = await validTokens();
    if (t) await start(t);
  }, [start, validTokens]);

  const value = useMemo(
    () => ({ ready, token: tokens?.accessToken ?? null, customer, signIn, signInForReview, signOut, refresh, getToken }),
    [ready, tokens, customer, signIn, signInForReview, signOut, refresh, getToken],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

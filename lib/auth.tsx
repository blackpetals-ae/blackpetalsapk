import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getItem, removeItem, setItem } from './storage';
import {
  getCustomer,
  signInCustomer,
  signUpCustomer,
  type Customer,
} from './account';

const TOKEN_KEY = 'bp_customer_token';

type AuthValue = {
  ready: boolean; // finished restoring the saved session
  token: string | null;
  customer: Customer | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);

  const load = useCallback(async (t: string) => {
    const c = await getCustomer(t);
    if (!c) throw new Error('Session expired');
    setToken(t);
    setCustomer(c);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const saved = await getItem(TOKEN_KEY);
        if (saved) await load(saved);
      } catch {
        await removeItem(TOKEN_KEY);
      } finally {
        setReady(true);
      }
    })();
  }, [load]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const t = await signInCustomer(email, password);
      await setItem(TOKEN_KEY, t);
      await load(t);
    },
    [load],
  );

  const signUp = useCallback(
    async (input: Parameters<AuthValue['signUp']>[0]) => {
      await signUpCustomer(input);
      await signIn(input.email, input.password);
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    await removeItem(TOKEN_KEY);
    setToken(null);
    setCustomer(null);
  }, []);

  const refresh = useCallback(async () => {
    if (token) await load(token);
  }, [token, load]);

  const value = useMemo(
    () => ({ ready, token, customer, signIn, signUp, signOut, refresh }),
    [ready, token, customer, signIn, signUp, signOut, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

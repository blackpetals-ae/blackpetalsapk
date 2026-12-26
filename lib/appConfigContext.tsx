// Gives every screen the settings published from the App Studio, and keeps them fresh.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { DEFAULT_CONFIG, fetchConfig, type AppConfig } from './appConfig';
import { expireShopData, shopDataLoaded } from './shopify';

type AppConfigValue = {
  config: AppConfig;
  /** True once Shopify has answered, or taken too long. */
  ready: boolean;
  /** Reads the settings again. Gives the last known ones when that fails. */
  refresh: () => Promise<AppConfig>;
  /** Reads the settings and everything on screen from Shopify again. */
  refreshAll: () => Promise<void>;
  /** Goes up with each refreshAll. Effects that load shop data depend on it. */
  refreshCount: number;
};

const AppConfigContext = createContext<AppConfigValue | null>(null);

const MAX_WAIT_MS = 4000;
const STALE_AFTER_MS = 60 * 1000;
const MAX_REFRESH_MS = 15 * 1000;

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export function AppConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [ready, setReady] = useState(false);
  const latest = useRef(DEFAULT_CONFIG);
  const loadedAt = useRef(0);

  const refresh = useCallback(async () => {
    const load = fetchConfig()
      .then(next => {
        latest.current = next;
        loadedAt.current = Date.now();
        setConfig(next);
      })
      .catch(err => console.warn('[app settings] could not be read:', String(err)));
    // A slow network must not hold up the screen or the checkout.
    await Promise.race([load, wait(MAX_WAIT_MS)]);
    return latest.current;
  }, []);

  const [refreshCount, setRefreshCount] = useState(0);
  const waiting = useRef<(() => void)[]>([]);

  const refreshAll = useCallback(async () => {
    // Settings first: they decide which collections the screens load.
    await refresh();
    expireShopData();
    await new Promise<void>(resolve => {
      waiting.current.push(resolve);
      setRefreshCount(n => n + 1);
    });
  }, [refresh]);

  // Runs after the same effect in every screen, so their loading has started by now.
  useEffect(() => {
    const done = waiting.current.splice(0);
    if (done.length) Promise.race([shopDataLoaded(), wait(MAX_REFRESH_MS)]).then(() => done.forEach(resolve => resolve()));
  }, [refreshCount]);

  useEffect(() => {
    refresh().then(() => setReady(true));
    // Pick up new settings when the customer comes back to the app.
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && Date.now() - loadedAt.current > STALE_AFTER_MS) refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const value = useMemo(() => ({ config, ready, refresh, refreshAll, refreshCount }), [config, ready, refresh, refreshAll, refreshCount]);
  return <AppConfigContext.Provider value={value}>{children}</AppConfigContext.Provider>;
}

export function useAppConfig(): AppConfigValue {
  const ctx = useContext(AppConfigContext);
  if (!ctx) throw new Error('useAppConfig must be used within an AppConfigProvider');
  return ctx;
}

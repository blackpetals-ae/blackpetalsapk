// Gives every screen the settings published from the App Studio, and keeps them fresh.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { DEFAULT_CONFIG, fetchConfig, type AppConfig } from './appConfig';

type AppConfigValue = {
  config: AppConfig;
  /** True once Shopify has answered, or taken too long. */
  ready: boolean;
  /** Reads the settings again. Gives the last known ones when that fails. */
  refresh: () => Promise<AppConfig>;
};

const AppConfigContext = createContext<AppConfigValue | null>(null);

const MAX_WAIT_MS = 4000;
const STALE_AFTER_MS = 60 * 1000;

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

  useEffect(() => {
    refresh().then(() => setReady(true));
    // Pick up new settings when the customer comes back to the app.
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && Date.now() - loadedAt.current > STALE_AFTER_MS) refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const value = useMemo(() => ({ config, ready, refresh }), [config, ready, refresh]);
  return <AppConfigContext.Provider value={value}>{children}</AppConfigContext.Provider>;
}

export function useAppConfig(): AppConfigValue {
  const ctx = useContext(AppConfigContext);
  if (!ctx) throw new Error('useAppConfig must be used within an AppConfigProvider');
  return ctx;
}

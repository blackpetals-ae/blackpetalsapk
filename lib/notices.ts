// What the bell in the header shows: offers now on the home screen, and the customer's
// orders on their way. The bell has a dot while there is one they haven't opened yet.

import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { getOrders, type OrderSummary } from './account';
import { useAppConfig } from './appConfigContext';
import { useAuth } from './auth';
import { isLive, type AppLink, type HomeSection } from './homeLayout';
import { orderState } from './orderState';
import { getItem, setItem } from './storage';

export type Notice =
  | { id: string; kind: 'offer'; title: string; body: string; link: AppLink }
  | { id: string; kind: 'order'; order: OrderSummary; state: string };

const KEY = 'bp_seen_notices';

/** Short, because the phone's secure storage only takes small values. */
function shortId(text: string): string {
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.codePointAt(0)!) | 0;
  return (hash >>> 0).toString(36);
}

function offersOf(sections: HomeSection[]): Notice[] {
  const offer = (title: string, body: string, link: AppLink): Notice => ({
    id: shortId(`${title}|${body}`), kind: 'offer', title, body, link,
  });
  return sections
    .filter(s => s.enabled)
    .flatMap(s => {
      if (s.type === 'announcement') return s.text ? [offer(s.text, '', s.link)] : [];
      if (s.type === 'slider') return s.slides.filter(x => x.title && isLive(x)).map(x => offer(x.title, x.subtitle, x.link));
      if (s.type === 'offers') return s.items.filter(x => x.title && isLive(x)).map(x => offer(x.title, x.subtitle, x.link));
      return [];
    });
}

const ordersOf = (orders: OrderSummary[]): Notice[] =>
  orders
    .map(order => ({ order, state: orderState(order) }))
    .filter(({ state }) => state.key === 'active')
    .map(({ order, state }) => ({ id: shortId(`${order.id}|${state.label}`), kind: 'order', order, state: state.label }));

/** Checked again each time the screen is opened. */
export function useNotices() {
  const { config, ready } = useAppConfig();
  const { customer, getToken } = useAuth();
  const customerId = customer?.id;
  const [loaded, setLoaded] = useState<{ customerId?: string; orders: OrderSummary[] }>({ orders: [] });
  const [seen, setSeen] = useState<string[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      getItem(KEY).then(saved => mounted && setSeen(saved ? saved.split(',') : []));
      if (customerId) {
        getToken()
          .then(token => (token ? getOrders(token) : []))
          .then(orders => mounted && setLoaded({ customerId, orders }))
          .catch(err => console.warn('[notices] orders could not be read:', String(err)));
      }
      return () => {
        mounted = false;
      };
    }, [customerId, getToken]),
  );

  // Orders of someone who has signed out since don't count.
  const orders = customerId && loaded.customerId === customerId ? loaded.orders : [];
  const notices = ready ? [...ordersOf(orders), ...offersOf(config.sections)] : [];
  return { notices, ready, hasNew: seen !== null && notices.some(n => !seen.includes(n.id)) };
}

/** Only what is showing now is kept, so the list can't grow. */
export const markSeen = (ids: string[]) => setItem(KEY, ids.join(','));

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { getOrders, type OrderSummary } from '../lib/account';
import { useLanguage } from '../lib/language';
import { orderState } from '../lib/orderState';
import { formatPrice } from '../lib/shopify';

const colors = { primary: '#d60407', background: '#fafafa', card: '#fff', text: '#1c0d15', muted: '#6b7280', border: '#e5e7eb' };

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
];

export default function MyOrdersScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { token } = useAuth();
  const { addItem } = useCart();
  const [tab, setTab] = useState('all');
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      setError('');
      setOrders(await getOrders(token));
    } catch (e: any) {
      setError(e.message ?? 'Could not load orders');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const shown = orders.filter(o => tab === 'all' || orderState(o).key === tab);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <MaterialIcons name="arrow-back-ios" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('My Orders')}</Text>
        <View style={{ width: 40 }} />
      </View>

      {!token ? (
        <View style={styles.center}>
          <MaterialIcons name="lock-outline" size={48} color={colors.muted} />
          <Text style={styles.empty}>{t('Sign in to see your orders and track deliveries.')}</Text>
          <TouchableOpacity style={styles.btn} onPress={() => router.push({ pathname: '/signin', params: { next: '/myorders' } })}>
            <Text style={styles.btnText}>{t('Sign in')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.tabs}>
            {TABS.map(({ id, label }) => (
              <TouchableOpacity key={id} style={[styles.tab, tab === id && styles.tabActive]} onPress={() => setTab(id)}>
                <Text style={[styles.tabText, tab === id && { color: '#fff' }]}>{t(label)}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {loading ? (
            <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
          ) : (
            <FlatList
              data={shown}
              keyExtractor={o => o.id}
              contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
              refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={colors.primary} />}
              ListEmptyComponent={<Text style={[styles.empty, { textAlign: 'center', marginTop: 40 }]}>{t(error || 'No orders yet.')}</Text>}
              renderItem={({ item: o }) => {
                const st = orderState(o);
                const first = o.items[0];
                return (
                  <View style={styles.card}>
                    <View style={styles.cardTop}>
                      <Text style={styles.orderName}>{t('Order {name}', { name: o.name })}</Text>
                      <View style={[styles.badge, { backgroundColor: st.bg }]}>
                        <Text style={[styles.badgeText, { color: st.fg }]}>{t(st.label)}</Text>
                      </View>
                    </View>
                    <View style={styles.cardBody}>
                      {!!first?.image && <Image source={{ uri: first.image }} style={styles.img} />}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.item} numberOfLines={2}>
                          {first?.title}{o.items.length > 1 ? t(' + {n} more', { n: o.items.length - 1 }) : ''}
                        </Text>
                        <Text style={styles.sub}>
                          {new Date(o.processedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · {formatPrice(o.total, o.currency)}
                        </Text>
                        {!!o.attributes['Delivery Date'] && (
                          <Text style={styles.sub}>{o.attributes['Pickup Location'] ? `${t('Pickup')}, ${o.attributes['Pickup Location']}` : t('Delivery')}: {o.attributes['Delivery Date']} {o.attributes['Delivery Time'] ?? ''}</Text>
                        )}
                      </View>
                    </View>
                    <View style={styles.actions}>
                      <TouchableOpacity style={styles.btn} onPress={() => router.push({ pathname: '/trackorder', params: { id: o.id } })}>
                        <Text style={styles.btnText}>{t('Track order')}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              }}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, height: 52 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  empty: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  tab: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  orderName: { fontSize: 15, fontWeight: '700', color: colors.text },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  cardBody: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  img: { width: 64, height: 64, borderRadius: 10, backgroundColor: '#f3f4f6' },
  item: { fontSize: 14, fontWeight: '600', color: colors.text },
  sub: { fontSize: 12, color: colors.muted, marginTop: 3 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 },
  btn: { backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});

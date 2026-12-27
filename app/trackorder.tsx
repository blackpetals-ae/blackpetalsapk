import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Linking, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../lib/auth';
import { useLanguage } from '../lib/language';
import { getOrders, type OrderSummary } from '../lib/account';
import { formatPrice } from '../lib/shopify';

const colors = { primary: '#d60407', background: '#fafafa', card: '#fff', text: '#1c0d15', muted: '#6b7280', border: '#e5e7eb', green: '#22c55e' };

export default function TrackOrderScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  // Opened from the menu there is no id, so the newest order is shown.
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { token, ready } = useAuth();
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    getOrders(token)
      .then(list => setOrder((id ? list.find(o => o.id === id) : list[0]) ?? null))
      .finally(() => setLoading(false));
  }, [token, id]);

  // Progress is derived from Shopify's real fulfilment status.
  const f = order?.fulfillmentStatus;
  const step = !order ? 0 : f === 'FULFILLED' ? 3 : f === 'PARTIALLY_FULFILLED' || f === 'IN_PROGRESS' ? 2 : 1;
  const steps = ['Order confirmed', 'Preparing your order', 'Out for delivery', 'Delivered'];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <MaterialIcons name="arrow-back-ios" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{order ? t('Order {name}', { name: order.name }) : t('Track order')}</Text>
        <View style={{ width: 40 }} />
      </View>

      {ready && !token ? (
        <View style={[styles.center, { padding: 24, gap: 16 }]}>
          <Text style={[styles.muted, { textAlign: 'center' }]}>{t('Sign in to see your orders and track deliveries.')}</Text>
          <TouchableOpacity
            style={[styles.btn, { paddingHorizontal: 32 }]}
            onPress={() => router.push({ pathname: '/signin', params: { next: '/trackorder' } })}
          >
            <Text style={styles.btnText}>{t('Sign in')}</Text>
          </TouchableOpacity>
        </View>
      ) : loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : !order ? (
        <View style={styles.center}><Text style={styles.muted}>{t(id ? 'Order not found.' : 'No orders yet.')}</Text></View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
          <View style={styles.card}>
            {steps.map((label, i) => {
              const done = i <= step;
              return (
                <View key={label} style={styles.stepRow}>
                  <View style={{ alignItems: 'center' }}>
                    <View style={[styles.dot, { backgroundColor: done ? colors.green : '#d1d5db' }]}>
                      {done && <MaterialIcons name="check" size={14} color="#fff" />}
                    </View>
                    {i < steps.length - 1 && <View style={[styles.line, { backgroundColor: i < step ? colors.green : '#e5e7eb' }]} />}
                  </View>
                  <Text style={[styles.stepText, { color: done ? colors.text : colors.muted }]}>{t(label)}</Text>
                </View>
              );
            })}
          </View>

          <View style={styles.card}>
            <Text style={styles.h}>{t(order.attributes['Pickup Location'] ? 'Pickup' : 'Delivery')}</Text>
            {!!order.attributes['Pickup Location'] && <Text style={styles.line2}>{order.attributes['Pickup Location']}</Text>}
            {!!order.attributes['Delivery Date'] && (
              <Text style={styles.line2}>{order.attributes['Delivery Date']} · {order.attributes['Delivery Time'] ?? ''}</Text>
            )}
            {!!order.attributes['Recipient Name'] && <Text style={styles.line2}>{order.attributes['Recipient Name']} · {order.attributes['Recipient Phone'] ?? ''}</Text>}
            {!!(order.attributes['Delivery Address'] || order.shippingAddress) && (
              <Text style={styles.muted}>{order.attributes['Delivery Address'] || order.shippingAddress}</Text>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.h}>{t('Items')}</Text>
            {order.items.map((it, i) => (
              <Text key={i} style={styles.line2}>{it.quantity} × {it.title}</Text>
            ))}
            <Text style={[styles.h, { marginTop: 10 }]}>{t('Total')} {formatPrice(order.total, order.currency)}</Text>
          </View>

          {order.tracking.map(({ url, number }, i) => (
            <TouchableOpacity key={i} style={styles.btn} onPress={() => url && Linking.openURL(url)}>
              <Text style={styles.btnText}>{t('Track shipment')} {number ? `(${number})` : ''}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={[styles.btn, { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.primary }]} onPress={() => Linking.openURL(order.statusUrl)}>
            <Text style={[styles.btnText, { color: colors.primary }]}>{t('View full order status')}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, height: 52 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  stepRow: { flexDirection: 'row', gap: 12 },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, height: 28 },
  stepText: { fontSize: 14, fontWeight: '600', marginTop: 2 },
  h: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 6 },
  line2: { fontSize: 14, color: colors.text, marginBottom: 3 },
  muted: { fontSize: 13, color: colors.muted },
  btn: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginBottom: 10 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});

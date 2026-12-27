import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppConfig } from '../lib/appConfigContext';
import { useLanguage } from '../lib/language';
import { openLink, titleOf } from '../lib/links';
import { markSeen, useNotices, type Notice } from '../lib/notices';
import { getCollections, type ShopifyCollection } from '../lib/shopify';

const colors = { primary: '#d60407', background: '#fafafa', text: '#1c0d15', muted: '#6b7280', border: '#e5e7eb' };

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { config } = useAppConfig();
  const { notices, ready } = useNotices();
  const [collections, setCollections] = useState<ShopifyCollection[]>([]);

  // Only for the name shown on top of the collection an offer opens.
  useEffect(() => {
    let mounted = true;
    getCollections()
      .then(all => mounted && setCollections(all))
      .catch(err => console.warn('[shopify] getCollections failed:', String(err)));
    return () => {
      mounted = false;
    };
  }, []);

  const shownIds = notices.map(n => n.id).join();
  useEffect(() => {
    if (shownIds) markSeen(shownIds.split(','));
  }, [shownIds]);

  const open = (n: Notice) =>
    n.kind === 'order'
      ? router.push({ pathname: '/trackorder', params: { id: n.order.id } })
      : openLink(n.link, config.support, titleOf(config, collections));

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          style={styles.back}
          accessibilityLabel={t('Back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        >
          <MaterialIcons name="arrow-back-ios" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('Notifications')}</Text>
        <View style={styles.back} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}>
        {!ready && <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />}
        {ready && notices.length === 0 && (
          <View style={styles.empty}>
            <MaterialIcons name="notifications-none" size={48} color={colors.muted} />
            <Text style={styles.body}>{t('Nothing new right now. Offers and order updates will show here.')}</Text>
          </View>
        )}
        {notices.map(n => {
          const opens = n.kind === 'order' || n.link.type !== 'none';
          return (
            <TouchableOpacity key={n.id} style={styles.card} activeOpacity={0.8} disabled={!opens} onPress={() => open(n)}>
              <View style={styles.icon}>
                <MaterialIcons name={n.kind === 'order' ? 'local-shipping' : 'local-offer'} size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{n.kind === 'order' ? t('Order {name}', { name: n.order.name }) : t(n.title)}</Text>
                {!!(n.kind === 'order' || n.body) && <Text style={styles.body}>{t(n.kind === 'order' ? n.state : n.body)}</Text>}
              </View>
              {opens && <MaterialIcons name="chevron-right" size={22} color="#cbd5e1" />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12 },
  back: { width: 40, height: 40, justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(214,4,7,0.1)', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  body: { fontSize: 14, color: colors.muted, marginTop: 2 },
  empty: { alignItems: 'center', gap: 12, paddingTop: 60, paddingHorizontal: 24 },
});

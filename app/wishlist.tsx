import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CartIcon } from '../components/cart-icon';
import { Price, SaleBadge } from '../components/price';
import { useAppConfig } from '../lib/appConfigContext';
import { useCart } from '../lib/cart';
import { useLanguage } from '../lib/language';
import { getProductsByIds, type ShopifyProduct } from '../lib/shopify';
import { usePullToRefresh } from '../lib/usePullToRefresh';
import { useWishlist } from '../lib/wishlist';

const colors = { primary: '#d60407', background: '#fafafa', text: '#1c0d15', muted: '#6b7280', border: '#e5e7eb' };

export default function WishlistScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { ids, ready, toggle } = useWishlist();
  const { addItem, itemCount } = useCart();
  const { refreshCount } = useAppConfig();
  const refreshControl = usePullToRefresh();
  const [products, setProducts] = useState<ShopifyProduct[] | null>(null);
  const [failed, setFailed] = useState(false);

  const wanted = ids.join();
  useEffect(() => {
    if (!wanted) return;
    let mounted = true;
    getProductsByIds(wanted.split(','))
      .then(list => {
        if (!mounted) return;
        setProducts(list);
        setFailed(false);
      })
      .catch(err => {
        console.warn('[shopify] wishlist failed:', String(err));
        if (mounted) setFailed(true);
      });
    return () => {
      mounted = false;
    };
  }, [wanted, refreshCount]);

  const shown = (products ?? []).filter(p => ids.includes(p.id));
  const loading = !ready || (ids.length > 0 && !products && !failed);

  const open = (p: ShopifyProduct) =>
    router.push({
      pathname: '/productdetails',
      params: {
        id: p.id,
        name: p.name,
        price: p.price.toString(),
        currency: p.currency,
        description: p.description,
        image: p.image,
        variantId: p.variantId,
      },
    });

  const add = (p: ShopifyProduct) => {
    addItem({
      productId: p.id,
      variantId: p.variantId,
      name: p.name,
      image: p.image,
      price: p.price,
      currency: p.currency,
      size: '',
      addOns: [],
      quantity: 1,
    });
  };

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
        <Text style={styles.title}>{t('Wishlist')}</Text>
        <TouchableOpacity
          style={styles.cart}
          accessibilityLabel={itemCount ? `${t('My Cart')}, ${itemCount}` : t('My Cart')}
          onPress={() => router.push('/cart')}
        >
          <CartIcon size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={shown}
        keyExtractor={p => p.id}
        refreshControl={refreshControl}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
          ) : (
            <View style={styles.empty}>
              <MaterialIcons name={failed ? 'error-outline' : 'favorite-border'} size={48} color={colors.muted} />
              <Text style={styles.body}>
                {t(failed ? 'Something went wrong. Please try again.' : 'Tap the heart on a product to keep it here.')}
              </Text>
              {!failed && (
                <TouchableOpacity style={styles.button} onPress={() => router.push('/category')}>
                  <Text style={styles.buttonText}>{t('Start Shopping')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )
        }
        renderItem={({ item: p }) => (
          <TouchableOpacity style={styles.card} activeOpacity={0.8} onPress={() => open(p)}>
            <View>
              <Image source={{ uri: p.image }} style={styles.image} />
              <SaleBadge variantId={p.variantId} price={p.price} top={4} left={4} fontSize={10} short />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={2}>{p.name}</Text>
              <Price variantId={p.variantId} price={p.price} currency={p.currency} style={styles.price} />
            </View>
            <TouchableOpacity style={styles.action} accessibilityLabel={t('Remove')} onPress={() => toggle(p.id)}>
              <MaterialIcons name="favorite" size={24} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={[styles.action, styles.add]} accessibilityLabel={t('Add to Cart')} onPress={() => add(p)}>
              <MaterialIcons name="add" size={24} color="#fff" />
            </TouchableOpacity>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12 },
  back: { width: 40, height: 40, justifyContent: 'center' },
  cart: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  image: { width: 72, height: 72, borderRadius: 12, backgroundColor: colors.border },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  price: { fontSize: 14, fontWeight: '600', color: colors.primary, marginTop: 4 },
  action: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  add: { backgroundColor: colors.primary },
  empty: { alignItems: 'center', gap: 16, paddingTop: 60, paddingHorizontal: 24 },
  body: { fontSize: 14, color: colors.muted, textAlign: 'center' },
  button: { backgroundColor: colors.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 },
  buttonText: { color: '#fff', fontWeight: '700' },
});

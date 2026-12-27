import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Platform,
  StatusBar,
  Image,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import AddOnName from '../components/add-on-name';
import { AddOnTabs } from '../components/add-on-tabs';
import { PageSections } from '../components/page-sections';
import { Price, SaleBadge } from '../components/price';
import { useCart } from '../lib/cart';
import { useAddOns } from '../lib/addons';
import { formatPrice } from '../lib/shopify';
import { NO_DISCOUNT, createShopifyCart, getDeliveryFee } from '../lib/account';
import { useAuth } from '../lib/auth';
import { useAppConfig } from '../lib/appConfigContext';
import { drawButton } from '../lib/buttons';
import { addOnsOf } from '../lib/columns';
import { addOnColumns } from '../lib/pages';
import { useLanguage } from '../lib/language';
import { usePullToRefresh } from '../lib/usePullToRefresh';

const { width, height } = Dimensions.get('window');

// Responsive scaling
const guidelineBaseWidth = 375;
const guidelineBaseHeight = 812;
const scale = (size: number) => (width / guidelineBaseWidth) * size;
const verticalScale = (size: number) => (height / guidelineBaseHeight) * size;
const moderateScale = (size: number, factor = 0.5) =>
  size + (scale(size) - size) * factor;

// Light theme colors
const colors = {
  primary: '#d60407',
  background: '#fafafa',
  cardBg: '#FFFFFF',
  text: '#1c0d15',
  textSecondary: '#6b6b6b',
  textMuted: '#6b7280',
  border: 'rgba(0, 0, 0, 0.05)',
  savingsGreen: '#2D6A4F',
};

// Cart item type
interface CartItem {
  id: string;
  name: string;
  variant: string;
  price: number;
  quantity: number;
  image: string;
}

// Add-on type
interface AddOn {
  id: string;
  name: string;
  price: number;
  icon: string;
}



export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const {
    items: cartItems,
    addItem,
    removeItem,
    updateQuantity,
    lineUnitPrice,
    lineTotal,
    subtotal,
    itemCount,
    currency,
  } = useCart();
  const { config, refreshCount } = useAppConfig();
  const { store, product: settings } = config;
  const checkoutLook = drawButton(config.buttons.checkout);
  const refreshControl = usePullToRefresh();
  const { addOnsEnabled } = settings;
  const { groups: addOnGroups, group: addOnGroup, pick: pickAddOnGroup } = useAddOns();
  const { token } = useAuth();
  const { discountCode, setDiscountCode, items: allItems } = useCart();
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  // Automatic discounts and codes, worked out by Shopify itself (it knows the real rules).
  const [{ discount, discountNames }, setDiscount] = useState(NO_DISCOUNT);

  // Re-ask Shopify whenever the cart or code changes.
  useEffect(() => {
    if (allItems.length === 0) {
      setDiscount(NO_DISCOUNT);
      return;
    }
    let mounted = true;
    createShopifyCart({ items: allItems, discountCodes: discountCode ? [discountCode] : [] })
      .then(c => {
        if (!mounted) return;
        if (discountCode && !c.codes.some(x => x.applicable)) {
          setDiscountCode('');
          setCouponError('That code is not valid for this cart.');
          return;
        }
        setDiscount(c);
      })
      .catch(() => mounted && setDiscount(NO_DISCOUNT));
    return () => {
      mounted = false;
    };
  }, [discountCode, setDiscountCode, allItems, refreshCount]);

  // Null until Shopify answers, or when it can't say.
  const [deliveryFee, setDeliveryFee] = useState<number | null>(null);
  useEffect(() => {
    let current = true;
    getDeliveryFee(allItems, discountCode ? [discountCode] : []).then(fee => current && setDeliveryFee(fee));
    return () => {
      current = false;
    };
  }, [allItems, discountCode, refreshCount]);

  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) return;
    setCouponBusy(true);
    setCouponError('');
    try {
      const c = await createShopifyCart({ items: allItems, discountCodes: [code] });
      if (c.codes.some(x => x.applicable)) {
        setDiscountCode(code);
        setCouponInput('');
      } else {
        setCouponError('That code is not valid for this cart.');
      }
    } catch (e: any) {
      setCouponError(e.message ?? 'Could not check the code.');
    } finally {
      setCouponBusy(false);
    }
  };

  const handleCheckout = () => {
    if (!token) {
      router.push({ pathname: '/signin', params: { next: '/checkout' } });
    } else {
      router.push('/checkout');
    }
  };

  const handleGoBack = () => {
    router.back();
  };



  const removeCoupon = () => setDiscountCode('');

  // The page's layout from the App Studio. A code that is already applied stays visible, so it can be removed.
  const sections = useAppConfig().config.pages.cart.map(s =>
    s.type === 'part' && s.part === 'coupon' && discountCode ? { ...s, enabled: true } : s,
  );
  const addOnLook = addOnsOf(width - scale(16) * 2, addOnColumns(sections), 1, moderateScale);

  // Totals derive from the shared cart; subtotal/itemCount come from context.
  const total = subtotal - discount + (deliveryFee ?? 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity style={styles.headerButton} onPress={handleGoBack}>
          <MaterialIcons name="arrow-back-ios" size={moderateScale(24)} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{t('Shopping Cart')}</Text>
          <Text style={styles.headerSubtitle}>{t(itemCount === 1 ? '{n} Item' : '{n} Items', { n: itemCount })}</Text>
        </View>
        <View style={styles.headerButton} />
      </View>

      <ScrollView
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + verticalScale(180) }}
      >
        <View style={styles.content}>
          <PageSections
            sections={sections}
            parts={{
              items: (
                <View style={styles.section}>
                  {cartItems.length === 0 ? (
                    <View style={styles.emptyCart}>
                      <MaterialIcons name="shopping-cart" size={moderateScale(64)} color={colors.border} />
                      <Text style={styles.emptyTitle}>{t('Your cart is empty')}</Text>
                      <Text style={styles.emptySubtitle}>{t('Add some beautiful flowers!')}</Text>
                      <TouchableOpacity
                        style={styles.shopButton}
                        onPress={() => router.push('/category')}
                      >
                        <Text style={styles.shopButtonText}>{t('Start Shopping')}</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    cartItems.map(item => (
                      <View key={item.lineId} style={styles.cartItem}>
                        <Image source={{ uri: item.image }} style={styles.itemImage} />
                        <View style={styles.itemDetails}>
                          <View style={styles.itemHeader}>
                            <Text style={styles.itemName}>{item.name}</Text>
                            <TouchableOpacity onPress={() => removeItem(item.lineId)}>
                              <MaterialIcons name="delete" size={moderateScale(20)} color={colors.textMuted} />
                            </TouchableOpacity>
                          </View>
                          <Text style={styles.itemVariant}>
                            {[item.size, ...item.addOns.map((a) => a.name)].filter(Boolean).join(' · ')}
                          </Text>
                          {!!item.message && (
                            <Text style={styles.itemVariant}>{t('Message')}: “{item.message}”</Text>
                          )}
                          <View style={styles.itemFooter}>
                            <View style={styles.quantityControl}>
                              <TouchableOpacity
                                style={styles.qtyButton}
                                onPress={() => updateQuantity(item.lineId, -1)}
                              >
                                <Text style={styles.qtyButtonText}>-</Text>
                              </TouchableOpacity>
                              <Text style={styles.qtyValue}>{item.quantity}</Text>
                              <TouchableOpacity
                                style={styles.qtyButton}
                                onPress={() => updateQuantity(item.lineId, 1)}
                              >
                                <Text style={styles.qtyButtonText}>+</Text>
                              </TouchableOpacity>
                            </View>
                            <Text style={styles.itemPrice}>{formatPrice(lineTotal(item), item.currency)}</Text>
                          </View>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              ),
              addOns: cartItems.length > 0 && addOnsEnabled && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>{t(settings.cartAddOnsTitle)}</Text>
                  <AddOnTabs groups={addOnGroups} active={addOnGroup?.handle} onPick={pickAddOnGroup} />
                  <ScrollView
                    key={addOnGroup?.handle}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: addOnLook.gap }}
                  >
                    {addOnGroup?.items.map(addon => (
                      <View key={addon.id} style={[styles.addOnCard, addOnLook.card]}>
                        <Image
                          source={{ uri: addon.image }}
                          style={styles.addOnImage}
                          resizeMode="cover"
                        />
                        <SaleBadge variantId={addon.variantId} price={addon.price} top={scale(8)} left={scale(8)} fontSize={moderateScale(9)} short />
                        <AddOnName name={addon.name} fit={addOnLook.fitName} style={styles.addOnName} />
                        <Price variantId={addon.variantId} price={addon.price} currency={addon.currency} style={[styles.addOnPrice, addOnLook.price]} />
                        <View style={styles.addOnFooter}>
                          <TouchableOpacity
                            style={styles.addOnButton}
                            hitSlop={10}
                            accessibilityLabel={t('Add to Cart')}
                            onPress={() =>
                              addItem({
                                productId: addon.id,
                                variantId: addon.variantId,
                                name: addon.name,
                                image: addon.image,
                                price: addon.price,
                                currency: addon.currency,
                                size: '',
                                addOns: [],
                                quantity: 1,
                              })
                            }
                          >
                            <MaterialIcons name="add" size={moderateScale(16)} color="#FFFFFF" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              ),
              coupon: cartItems.length > 0 && (store.couponsEnabled || !!discountCode) && (
                <View style={styles.section}>
                  <Text style={styles.couponLabel}>{t('Discount code')}</Text>
                  {!!couponError && <Text style={{ color: colors.primary, marginBottom: 6 }}>{t(couponError)}</Text>}
                  {discountCode ? (
                    <View style={styles.couponCard}>
                      <View style={styles.couponLeft}>
                        <MaterialIcons name="local-activity" size={moderateScale(24)} color={colors.primary} />
                        <View>
                          <Text style={styles.couponCode}>{discountCode}</Text>
                          <Text style={styles.couponSuccess}>{t('Applied successfully!')}</Text>
                        </View>
                      </View>
                      <TouchableOpacity onPress={removeCoupon}>
                        <Text style={styles.couponRemove}>{t('Remove')}</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.couponInputCard}>
                      <MaterialIcons name="local-activity" size={moderateScale(24)} color={colors.textMuted} />
                      <TextInput
                        style={[styles.couponPlaceholder, { color: colors.text, padding: 0 }]}
                        placeholder={t('Enter discount code')}
                        placeholderTextColor={colors.textMuted}
                        value={couponInput}
                        onChangeText={setCouponInput}
                        autoCapitalize="characters"
                        autoCorrect={false}
                      />
                      <TouchableOpacity style={styles.applyButton} onPress={applyCoupon} disabled={couponBusy}>
                        <Text style={styles.applyButtonText}>{couponBusy ? '…' : t('Apply')}</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ),
              totals: cartItems.length > 0 && (
                <View style={styles.section}>
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>{t('Subtotal')}</Text>
                    <Text style={styles.priceValue}>{formatPrice(subtotal, currency)}</Text>
                  </View>
                  {discount > 0 && (
                    <View style={styles.priceRow}>
                      <Text style={styles.priceLabel}>{t('Discount')}{discountNames.length > 0 && ` (${discountNames.join(', ')})`}</Text>
                      <Text style={[styles.priceValue, styles.discountValue]}>-{formatPrice(discount, currency)}</Text>
                    </View>
                  )}
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>{t('Delivery')}</Text>
                    {deliveryFee === 0 ? (
                      <View style={styles.freeBadge}>
                        <Text style={styles.freeText}>{t(store.cartDeliveryLabel)}</Text>
                      </View>
                    ) : (
                      <Text style={styles.priceValue}>
                        {deliveryFee === null ? t('Shown at checkout') : formatPrice(deliveryFee, currency)}
                      </Text>
                    )}
                  </View>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>{t('Total')}</Text>
                    <Text style={styles.totalValue}>{formatPrice(total, currency)}</Text>
                  </View>
                </View>
              ),
            }}
          />
        </View>
      </ScrollView>

      {/* Bottom Checkout Bar */}
      {cartItems.length > 0 && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + verticalScale(16) }]}>
          {!store.ordersOpen && <Text style={styles.closedMessage}>{t(store.closedMessage)}</Text>}
          <View style={styles.bottomBarContent}>
            <View style={styles.totalPayContainer}>
              <Text style={styles.totalPayLabel}>{t('TOTAL PAY')}</Text>
              <Text style={styles.totalPayValue}>{formatPrice(total, currency)}</Text>
            </View>
            <TouchableOpacity
              style={[
                styles.checkoutButton,
                { borderRadius: checkoutLook.radius(moderateScale(28)), ...checkoutLook.shadow },
                !store.ordersOpen && { opacity: 0.4 },
              ]}
              activeOpacity={0.9}
              disabled={!store.ordersOpen}
              onPress={handleCheckout}
            >
              <LinearGradient
                colors={checkoutLook.standardColor ? ['#d60407', '#ef4a4c'] : [checkoutLook.fill, checkoutLook.fill]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.checkoutGradient, { height: checkoutLook.px(moderateScale(56)) }]}
              >
                <Text
                  style={[styles.checkoutText, { fontSize: checkoutLook.px(moderateScale(16)), color: checkoutLook.ink }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {t('Proceed to Checkout')}
                </Text>
                <MaterialIcons name="arrow-forward" size={checkoutLook.px(moderateScale(20))} color={checkoutLook.ink} />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  closedMessage: {
    color: colors.primary,
    fontWeight: '600',
    marginBottom: verticalScale(10),
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
    backgroundColor: 'rgba(255, 245, 247, 0.9)',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerButton: {
    width: moderateScale(40),
    height: moderateScale(40),
    borderRadius: moderateScale(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: moderateScale(20),
    fontWeight: '700',
    color: colors.text,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  headerSubtitle: {
    fontSize: moderateScale(10),
    fontWeight: '500',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginTop: verticalScale(2),
  },
  content: {
    paddingHorizontal: scale(16),
    paddingTop: verticalScale(24),
  },
  section: {
    marginBottom: verticalScale(32),
  },
  sectionTitle: {
    fontSize: moderateScale(20),
    fontWeight: '700',
    color: colors.text,
    marginBottom: verticalScale(16),
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  emptyCart: {
    alignItems: 'center',
    paddingVertical: verticalScale(60),
  },
  emptyTitle: {
    fontSize: moderateScale(20),
    fontWeight: '700',
    color: colors.text,
    marginTop: verticalScale(16),
  },
  emptySubtitle: {
    fontSize: moderateScale(14),
    color: colors.textMuted,
    marginTop: verticalScale(8),
  },
  shopButton: {
    marginTop: verticalScale(24),
    backgroundColor: colors.primary,
    paddingHorizontal: scale(32),
    paddingVertical: verticalScale(14),
    borderRadius: moderateScale(24),
  },
  shopButtonText: {
    fontSize: moderateScale(14),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cartItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: moderateScale(16),
    padding: scale(16),
    flexDirection: 'row',
    gap: scale(16),
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: verticalScale(12),
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  itemImage: {
    width: moderateScale(96),
    height: moderateScale(96),
    borderRadius: moderateScale(12),
  },
  itemDetails: {
    flex: 1,
    justifyContent: 'space-between',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  itemName: {
    fontSize: moderateScale(18),
    fontWeight: '700',
    color: colors.text,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    flex: 1,
    marginRight: scale(8),
  },
  itemVariant: {
    fontSize: moderateScale(12),
    color: colors.textMuted,
    marginTop: verticalScale(2),
  },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: verticalScale(8),
  },
  quantityControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: moderateScale(20),
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(6),
    borderWidth: 1,
    borderColor: 'rgba(214, 4, 7, 0.1)',
    gap: scale(12),
  },
  qtyButton: {
    width: moderateScale(24),
    height: moderateScale(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyButtonText: {
    fontSize: moderateScale(18),
    fontWeight: '700',
    color: colors.primary,
  },
  qtyValue: {
    fontSize: moderateScale(14),
    fontWeight: '700',
    color: colors.text,
    minWidth: moderateScale(16),
    textAlign: 'center',
  },
  itemPrice: {
    fontSize: moderateScale(18),
    fontWeight: '700',
    color: colors.primary,
  },
  addOnCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: moderateScale(14),
    padding: scale(4),
    paddingBottom: scale(8),
    borderWidth: 1,
    borderColor: colors.border,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  addOnIconContainer: {
    width: '100%',
    height: moderateScale(96),
    backgroundColor: '#f3f4f6',
    borderRadius: moderateScale(12),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: verticalScale(12),
  },
  addOnImage: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: moderateScale(10),
    marginBottom: verticalScale(6),
  },
  addOnName: {
    fontSize: moderateScale(10.5),
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  // At the bottom of every card, however many lines the name takes.
  addOnFooter: {
    marginTop: 'auto',
    paddingTop: verticalScale(6),
    alignItems: 'center',
  },
  addOnPrice: {
    textAlign: 'center',
    fontSize: moderateScale(10),
    fontWeight: '700',
    color: colors.primary,
  },
  addOnButton: {
    width: moderateScale(24),
    height: moderateScale(24),
    borderRadius: moderateScale(12),
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponLabel: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: colors.text,
    marginBottom: verticalScale(12),
  },
  couponCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: moderateScale(16),
    padding: scale(16),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(214, 4, 7, 0.3)',
  },
  couponLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(12),
  },
  couponCode: {
    fontSize: moderateScale(14),
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  couponSuccess: {
    fontSize: moderateScale(10),
    fontWeight: '500',
    color: colors.savingsGreen,
    marginTop: verticalScale(2),
  },
  couponRemove: {
    fontSize: moderateScale(12),
    fontWeight: '700',
    color: colors.textMuted,
  },
  couponInputCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: moderateScale(16),
    padding: scale(16),
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(12),
    borderWidth: 1,
    borderColor: colors.border,
  },
  couponPlaceholder: {
    flex: 1,
    fontSize: moderateScale(14),
    color: colors.textMuted,
  },
  applyButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(20),
  },
  applyButtonText: {
    fontSize: moderateScale(12),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(12),
  },
  priceLabel: {
    fontSize: moderateScale(14),
    color: colors.textMuted,
  },
  priceValue: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: colors.text,
  },
  discountValue: {
    color: colors.savingsGreen,
  },
  freeBadge: {
    backgroundColor: 'rgba(45, 106, 79, 0.1)',
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(2),
    borderRadius: moderateScale(4),
  },
  freeText: {
    fontSize: moderateScale(10),
    fontWeight: '700',
    color: colors.savingsGreen,
    letterSpacing: 1,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: verticalScale(16),
    marginTop: verticalScale(4),
  },
  totalLabel: {
    fontSize: moderateScale(18),
    fontWeight: '700',
    color: colors.text,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  totalValue: {
    fontSize: moderateScale(24),
    fontWeight: '700',
    color: colors.primary,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: scale(24),
    paddingTop: verticalScale(16),
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bottomBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(16),
  },
  totalPayContainer: {
    gap: verticalScale(2),
  },
  totalPayLabel: {
    fontSize: moderateScale(10),
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 2,
  },
  totalPayValue: {
    fontSize: moderateScale(20),
    fontWeight: '700',
    color: colors.primary,
  },
  checkoutButton: {
    flex: 1,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  checkoutGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(8),
  },
  checkoutText: {
    flexShrink: 1,
    fontWeight: '700',
  },
});
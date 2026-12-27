import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Platform,
  ImageBackground,
  StatusBar,
  TextInput,
  Image,
  FlatList,
  Linking,
  Share,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import AddOnName from '../components/add-on-name';
import { AddOnTabs } from '../components/add-on-tabs';
import { PageSections } from '../components/page-sections';
import { Price, PriceText, SaleBadge } from '../components/price';
import { addOnsOf } from '../lib/columns';
import { addOnColumns, showsPart } from '../lib/pages';
import { useCart } from '../lib/cart';
import { useAddOns } from '../lib/addons';
import { getDeliveryFee } from '../lib/account';
import { useAppConfig } from '../lib/appConfigContext';
import { drawButton } from '../lib/buttons';
import { useLanguage } from '../lib/language';
import { usePullToRefresh } from '../lib/usePullToRefresh';
import { formatPrice, getProductDetails, type ProductMedia, type ShopifyProduct } from '../lib/shopify';
import { useSalePrice } from '../lib/sales';
import { useWishlist } from '../lib/wishlist';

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
  background: '#f8f5f7',
  cardBg: '#FFFFFF',
  text: '#1c0d15',
  textSecondary: '#6b7280',
  border: '#f3f4f6',
};

// Size options

// Add-ons come from lib/addons.ts so every screen agrees on the price.


export default function ProductDetailsScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const params = useLocalSearchParams();
  
  // Product data comes entirely from the Shopify-backed screen that navigated
  // here. There are no fallback prices: a missing price renders as unavailable
  // rather than as a made-up number.
  // Once Shopify answers, its current name and price replace the ones passed in.
  const [current, setCurrent] = useState<ShopifyProduct | null>(null);
  const product = {
    id: (params.id as string) ?? '',
    variantId: current?.variantId || ((params.variantId as string) ?? ''),
    name: current?.name ?? (params.name as string) ?? '',
    price: current?.price ?? (params.price !== undefined ? Number(params.price) : NaN),
    currency: current?.currency ?? ((params.currency as string) || 'AED'),
    rating: params.rating ? Number(params.rating) : 0,
    reviews: params.reviews ? Number(params.reviews) : 0,
    description: (params.description as string) || '',
    image: (params.image as string) || '',
  };
  const hasPrice = Number.isFinite(product.price);

  const wishlist = useWishlist();
  const isFavorite = wishlist.has(product.id);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [personalMessage, setPersonalMessage] = useState('');
  const { addItem, ensureItem } = useCart();
  const { config, refreshCount } = useAppConfig();
  const settings = config.product;
  const photoLook = drawButton(config.buttons.photo);
  const buyLook = drawButton(config.buttons.buy);
  const photoButton = [
    styles.glassButton,
    {
      width: photoLook.px(moderateScale(40)),
      height: photoLook.px(moderateScale(40)),
      borderRadius: photoLook.radius(moderateScale(20)),
    },
  ];
  // Side by side, so the extra touch area must not cover the next button.
  const photoSlop = Math.min(scale(4), photoLook.touch(moderateScale(40)));
  const buyShape = { paddingVertical: buyLook.px(verticalScale(16)), borderRadius: buyLook.radius(moderateScale(24)) };
  const buyTextSize = { fontSize: buyLook.px(moderateScale(14)) };
  const refreshControl = usePullToRefresh(insets.top);
  const { addOnsEnabled } = settings;
  const { groups: addOnGroups, group: addOnGroup, pick: pickAddOnGroup } = useAddOns();

  const sections = useAppConfig().config.pages.product;
  const addOnLook = addOnsOf(width - scale(24) * 2, addOnColumns(sections), 2, moderateScale);

  // An add-on can be in more than one collection; it is still one add-on.
  const addOns = [...new Map(addOnGroups.flatMap(g => g.items).map(a => [a.id, a])).values()];
  // Settings can arrive after a choice was made, so only what is still on offer counts.
  const chosenAddOns = addOnsEnabled && showsPart(sections, 'addOns') ? addOns.filter(a => selectedAddOns.includes(a.id)) : [];

  const [deliveryFee, setDeliveryFee] = useState<number | null>(null);
  useEffect(() => {
    if (!product.variantId) return;
    let current = true;
    getDeliveryFee([{ variantId: product.variantId, name: '', quantity: 1, addOns: [] }]).then(
      fee => current && setDeliveryFee(fee),
    );
    return () => {
      current = false;
    };
  }, [product.variantId, refreshCount]);

  // Full gallery (images + videos) and full description load from Shopify; the
  // single image/description passed from the list show meanwhile.
  const [media, setMedia] = useState<ProductMedia[]>(
    product.image ? [{ type: 'image', url: product.image }] : []
  );
  const [fullDescription, setFullDescription] = useState('');
  const [activeSlide, setActiveSlide] = useState(0);
  const gallery = useRef<FlatList<ProductMedia>>(null);

  useEffect(() => {
    if (!product.id) return;
    let mounted = true;
    getProductDetails(product.id)
      .then(d => {
        if (!mounted) return;
        if (d.product) setCurrent(d.product);
        if (d.media.length) setMedia(d.media);
        if (d.description) setFullDescription(d.description);
      })
      .catch(err => console.warn('[shopify] getProductDetails failed:', String(err)));
    return () => {
      mounted = false;
    };
  }, [product.id, refreshCount]);

  const onGalleryScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setActiveSlide(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const showSlide = (index: number) => gallery.current?.scrollToIndex({ index, animated: true });

  const toggleAddOn = (addOnId: string) => {
    setSelectedAddOns(prev =>
      prev.includes(addOnId)
        ? prev.filter(id => id !== addOnId)
        : [...prev, addOnId]
    );
  };

  const handleGoBack = () => {
    router.back();
  };

  const handleShare = () => {
    const page = current?.handle ? `products/${current.handle}` : '';
    Share.share({ message: `${product.name} https://blackpetals.ae/${page}` }).catch(err =>
      console.warn('[share] failed:', String(err)),
    );
  };

  const cartItem = () => ({
    productId: product.id,
    variantId: product.variantId,
    name: product.name,
    image: product.image,
    price: product.price,
    currency: product.currency,
    size: '',
    addOns: chosenAddOns.map(a => ({ id: a.id, variantId: a.variantId, name: a.name, price: a.price })),
    message: (settings.messageEnabled && showsPart(sections, 'message') && personalMessage.trim()) || undefined,
    quantity: 1,
  });

  const handleAddToCart = () => {
    if (!hasPrice) return;
    addItem(cartItem());
    router.push('/cart');
  };

  // Straight to checkout, which asks a guest to sign in first.
  const handleBuyNow = () => {
    if (!hasPrice) return;
    ensureItem(cartItem());
    router.push('/checkout');
  };

  // Calculate total price
  const addOnsTotal = chosenAddOns.reduce((total, a) => total + a.price, 0);
  const totalPrice = product.price + addOnsTotal;
  // And after the shop's automatic discounts
  const salePrice = useSalePrice([product.variantId, ...chosenAddOns.map(a => a.variantId)]);
  const totalNow = chosenAddOns.reduce(
    (total, a) => total + salePrice(a.variantId, a.price),
    salePrice(product.variantId, product.price),
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + verticalScale(120) }}
      >
        {/* Hero Image Section */}
        <View style={styles.heroContainer}>
          <FlatList
            ref={gallery}
            data={media}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            keyExtractor={(m, i) => `${m.type}-${i}`}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onGalleryScroll}
            scrollEventThrottle={16}
            renderItem={({ item }) => (
              <View style={{ width, height: height * 0.5 }}>
                <Image
                  source={{ uri: item.type === 'video' ? item.poster : item.url }}
                  style={{ width, height: height * 0.5 }}
                  resizeMode="cover"
                />
                {item.type === 'video' && (
                  <TouchableOpacity
                    style={styles.playButton}
                    activeOpacity={0.8}
                    onPress={() => Linking.openURL(item.url)}
                  >
                    <MaterialIcons name="play-arrow" size={moderateScale(40)} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
              </View>
            )}
          />

          {/* Top Navigation (overlay) */}
          <LinearGradient
            colors={['rgba(0,0,0,0.4)', 'transparent']}
            style={[styles.heroOverlay, { pointerEvents: 'box-none' }]}
          >
            <View style={[styles.topNav, { paddingTop: insets.top + verticalScale(8) }]}>
              <TouchableOpacity style={photoButton} hitSlop={photoSlop} onPress={handleGoBack}>
                <MaterialIcons name="arrow-back" size={photoLook.px(moderateScale(24))} color="#FFFFFF" />
              </TouchableOpacity>
              <View style={styles.topNavRight}>
                <TouchableOpacity style={photoButton} hitSlop={photoSlop} accessibilityLabel={t('Share')} onPress={handleShare}>
                  <MaterialIcons name="share" size={photoLook.px(moderateScale(24))} color="#FFFFFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={photoButton}
                  hitSlop={photoSlop}
                  accessibilityLabel={t('Wishlist')}
                  onPress={() => wishlist.toggle(product.id)}
                >
                  <MaterialIcons
                    name={isFavorite ? 'favorite' : 'favorite-border'}
                    size={photoLook.px(moderateScale(24))}
                    color={isFavorite ? colors.primary : '#FFFFFF'}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </LinearGradient>

          {/* Under the back button, which has the corner itself. */}
          <SaleBadge
            variantId={product.variantId}
            price={product.price}
            top={insets.top + verticalScale(20) + photoLook.px(moderateScale(40))}
            left={scale(16)}
            fontSize={moderateScale(14)}
          />

          {/* On a dark pill, so it stays readable on light photos. */}
          {media.length > 1 && (
            <View style={styles.counter} pointerEvents="none">
              <MaterialIcons name="photo-library" size={moderateScale(14)} color="#FFFFFF" />
              <Text style={styles.counterText}>{`${Math.min(activeSlide + 1, media.length)} / ${media.length}`}</Text>
            </View>
          )}
        </View>

        {/* Product Details Card */}
        <View style={styles.detailsCard}>
          {media.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.thumbnails}
              contentContainerStyle={styles.thumbnailsContent}
            >
              {media.map((m, i) => (
                <TouchableOpacity
                  key={`${m.type}-${i}`}
                  style={[styles.thumbnail, i === activeSlide && styles.thumbnailActive]}
                  accessibilityRole="button"
                  accessibilityLabel={t(m.type === 'video' ? 'Video {n}' : 'Photo {n}', { n: i + 1 })}
                  accessibilityState={{ selected: i === activeSlide }}
                  onPress={() => showSlide(i)}
                >
                  <Image source={{ uri: m.type === 'video' ? m.poster : m.url }} style={styles.thumbnailImage} />
                  {m.type === 'video' && (
                    <View style={styles.thumbnailPlay}>
                      <MaterialIcons name="play-arrow" size={moderateScale(24)} color="#FFFFFF" />
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          <PageSections
            sections={sections}
            gutter={scale(24)}
            parts={{
              title: (
                <View style={styles.headerRow}>
                  <View style={styles.titleContainer}>
                    <Text style={styles.productName}>{product.name}</Text>
                    {settings.showRating && product.reviews > 0 && (
                      <View style={styles.ratingRow}>
                        <MaterialIcons name="star" size={moderateScale(16)} color={colors.primary} />
                        <Text style={styles.ratingText}>{product.rating}</Text>
                        <Text style={styles.reviewsText}>({t('{n} Reviews', { n: product.reviews })})</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.priceContainer}>
                    {hasPrice ? (
                      <PriceText price={totalPrice} now={totalNow} currency={product.currency} style={styles.priceText} stacked />
                    ) : (
                      <Text style={styles.priceText}>{t('Price unavailable')}</Text>
                    )}
                    {/* The label is only a promise the shop keeps, so a real fee is always shown as such. */}
                    {deliveryFee !== null && !!settings.shippingLabel && (
                      <Text style={styles.shippingText}>
                        {deliveryFee === 0 ? t(settings.shippingLabel) : `+ ${formatPrice(deliveryFee, product.currency)} ${t('DELIVERY')}`}
                      </Text>
                    )}
                  </View>
                </View>
              ),
              description: (
                <Text style={styles.description}>{fullDescription || product.description}</Text>
              ),
              addOns: addOnsEnabled && (
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>{t(settings.addOnsTitle)}</Text>
                    {addOnGroup && (
                      <TouchableOpacity
                        onPress={() =>
                          router.push({ pathname: '/category', params: { handle: addOnGroup.handle, name: addOnGroup.name } })
                        }
                      >
                        <Text style={styles.viewAllText}>{t('View All')}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  <AddOnTabs groups={addOnGroups} active={addOnGroup?.handle} onPick={pickAddOnGroup} chosen={selectedAddOns} />
                  <ScrollView
                    key={addOnGroup?.handle}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: addOnLook.gap }}
                  >
                    {addOnGroup?.items.map((addOn) => (
                      <TouchableOpacity
                        key={addOn.id}
                        style={[
                          styles.addOnCard,
                          addOnLook.card,
                          selectedAddOns.includes(addOn.id) && styles.addOnCardActive,
                        ]}
                        onPress={() => toggleAddOn(addOn.id)}
                      >
                        <View style={styles.addOnImageContainer}>
                          <Image source={{ uri: addOn.image }} style={styles.addOnImage} />
                          <SaleBadge variantId={addOn.variantId} price={addOn.price} top={scale(4)} left={scale(4)} fontSize={moderateScale(9)} short />
                        </View>
                        <AddOnName name={addOn.name} fit={addOnLook.fitName} style={styles.addOnName} />
                        <Price variantId={addOn.variantId} price={addOn.price} currency={addOn.currency} style={[styles.addOnPrice, addOnLook.price]} />
                        <TouchableOpacity
                          style={styles.addOnButton}
                          onPress={() => toggleAddOn(addOn.id)}
                        >
                          <MaterialIcons
                            name={selectedAddOns.includes(addOn.id) ? 'check-circle' : 'add-circle'}
                            size={moderateScale(24)}
                            color={colors.primary}
                          />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              ),
              message: settings.messageEnabled && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>{t('PERSONAL MESSAGE')}</Text>
                  <TextInput
                    style={styles.messageInput}
                    placeholder={t('Type your message here...')}
                    placeholderTextColor="#9ca3af"
                    value={personalMessage}
                    maxLength={settings.messageMaxLength}
                    onChangeText={setPersonalMessage}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                  />
                </View>
              ),
            }}
          />
        </View>
      </ScrollView>

      {/* Fixed Bottom Action Bar */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + verticalScale(16) }]}>
        <View style={styles.bottomBarContent}>
          <TouchableOpacity style={[styles.buyNowButton, buyShape, { borderColor: buyLook.fill }]} disabled={!hasPrice} onPress={handleBuyNow}>
            <Text style={[styles.buyNowText, buyTextSize, { color: buyLook.fill }]} numberOfLines={1} adjustsFontSizeToFit>{t('Buy Now')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.addToCartButton, buyShape, { backgroundColor: buyLook.fill, ...buyLook.shadow }]}
            disabled={!hasPrice}
            onPress={handleAddToCart}
          >
            <MaterialIcons name="shopping-bag" size={buyLook.px(moderateScale(20))} color={buyLook.ink} />
            <Text style={[styles.addToCartText, buyTextSize, { color: buyLook.ink }]} numberOfLines={1}>{t('Add to Cart')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  heroContainer: {
    height: height * 0.5,
    width: '100%',
  },
  heroImage: {
    flex: 1,
  },
  heroGradient: {
    flex: 1,
  },
  heroOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: verticalScale(120),
  },
  playButton: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -moderateScale(32),
    marginLeft: -moderateScale(32),
    width: moderateScale(64),
    height: moderateScale(64),
    borderRadius: moderateScale(32),
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: scale(16),
  },
  topNavRight: {
    flexDirection: 'row',
    gap: scale(8),
  },
  glassButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  counter: {
    position: 'absolute',
    bottom: verticalScale(40) + moderateScale(12),
    right: scale(16),
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    paddingHorizontal: scale(10),
    paddingVertical: verticalScale(5),
    borderRadius: moderateScale(14),
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  counterText: {
    color: '#FFFFFF',
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
  // Runs to both edges of the card, so a cut-off picture shows there is more to scroll.
  thumbnails: {
    marginHorizontal: -scale(24),
    marginBottom: verticalScale(20),
  },
  thumbnailsContent: {
    paddingHorizontal: scale(24),
    gap: scale(8),
  },
  thumbnail: {
    width: moderateScale(60),
    height: moderateScale(60),
    borderRadius: moderateScale(12),
    borderWidth: 2,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  thumbnailActive: {
    borderColor: colors.primary,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  thumbnailPlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  detailsCard: {
    marginTop: -verticalScale(40),
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: moderateScale(40),
    borderTopRightRadius: moderateScale(40),
    paddingHorizontal: scale(24),
    paddingTop: verticalScale(32),
    minHeight: height * 0.6,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -8 },
        shadowOpacity: 0.1,
        shadowRadius: 16,
      },
      android: {
        elevation: 16,
      },
    }),
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: verticalScale(16),
  },
  titleContainer: {
    flex: 1,
    paddingRight: scale(16),
  },
  productName: {
    fontSize: moderateScale(28),
    fontWeight: '700',
    color: colors.text,
    fontStyle: 'italic',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: verticalScale(4),
    gap: scale(4),
  },
  ratingText: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: colors.text,
  },
  reviewsText: {
    fontSize: moderateScale(14),
    color: colors.textSecondary,
    marginLeft: scale(4),
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  priceText: {
    textAlign: 'right',
    fontSize: moderateScale(28),
    fontWeight: '800',
    color: colors.primary,
  },
  shippingText: {
    fontSize: moderateScale(10),
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 1,
  },
  description: {
    fontSize: moderateScale(14),
    lineHeight: moderateScale(22),
    color: colors.textSecondary,
    marginBottom: verticalScale(24),
  },
  section: {
    marginBottom: verticalScale(24),
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(16),
  },
  sectionTitle: {
    fontSize: moderateScale(12),
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 2,
    marginBottom: verticalScale(16),
  },
  viewAllText: {
    fontSize: moderateScale(12),
    fontWeight: '700',
    color: colors.primary,
  },
  sizeOptions: {
    flexDirection: 'row',
    gap: scale(12),
  },
  sizeButton: {
    flex: 1,
    paddingVertical: verticalScale(14),
    borderRadius: moderateScale(24),
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  sizeButtonText: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: colors.text,
  },
  sizeButtonTextActive: {
    color: '#FFFFFF',
  },
  addOnCard: {
    backgroundColor: colors.background,
    borderRadius: moderateScale(14),
    padding: scale(4),
    paddingBottom: scale(8),
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  addOnCardActive: {
    borderColor: 'rgba(214, 4, 7, 0.2)',
  },
  addOnImageContainer: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: moderateScale(10),
    backgroundColor: '#FFFFFF',
    marginBottom: verticalScale(6),
    overflow: 'hidden',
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
  addOnImage: {
    width: '100%',
    height: '100%',
  },
  addOnName: {
    fontSize: moderateScale(10.5),
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  addOnPrice: {
    textAlign: 'center',
    fontSize: moderateScale(10),
    fontWeight: '800',
    color: colors.primary,
  },
  // At the bottom of every card, however many lines the name takes.
  addOnButton: {
    marginTop: 'auto',
    paddingTop: verticalScale(6),
  },
  messageInput: {
    backgroundColor: colors.background,
    borderRadius: moderateScale(16),
    padding: scale(16),
    fontSize: moderateScale(14),
    color: colors.text,
    minHeight: verticalScale(100),
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: scale(24),
    paddingTop: verticalScale(16),
    ...Platform.select({
      ios: {
        backdropFilter: 'blur(20px)',
      },
    }),
  },
  bottomBarContent: {
    flexDirection: 'row',
    gap: scale(16),
  },
  buyNowButton: {
    flex: 0.4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyNowText: {
    fontWeight: '700',
  },
  addToCartButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(8),
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  addToCartText: {
    fontWeight: '700',
  },
});
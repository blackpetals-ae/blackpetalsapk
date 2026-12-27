import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  Dimensions,
  Platform,
  ImageBackground,
  StatusBar,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { CartIcon } from '../components/cart-icon';
import { FilterSheet } from '../components/filter-sheet';
import { PageSections } from '../components/page-sections';
import { Price, SaleBadge } from '../components/price';
import { SmallProductCard } from '../components/small-product-card';
import {
  getAllTabProducts,
  getCategoryTabs,
  getProductColors,
  getProductsByCollection,
  type ShopifyProduct,
} from '../lib/shopify';
import { useWishlist } from '../lib/wishlist';
import { useCart } from '../lib/cart';
import { useAppConfig } from '../lib/appConfigContext';
import { drawButton } from '../lib/buttons';
import { PRODUCT_NAME_BELOW_FROM, gridOf } from '../lib/columns';
import { choicesIn, flowersOf } from '../lib/flowers';
import { useLanguage } from '../lib/language';
import { shownPrice, useSalePrice } from '../lib/sales';
import { NO_FILTERS, applyFilters, countFilters, searchProducts, usesPrices } from '../lib/search';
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
  background: '#f8f6f7',
  cardBg: '#FFFFFF',
  text: '#1b0d15',
  textSecondary: '#6b6b6b',
  border: '#e5e5e5',
};

// Products are now loaded live from Shopify (see lib/shopify.ts).

export default function CategoryScreen() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('all');
  const wishlist = useWishlist();
  const tabScrollRef = useRef<ScrollView>(null);

  // Live Shopify products
  const [products, setProducts] = useState<ShopifyProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // When opened from a collection card we get its handle + title. The home screen's
  // search box gives `q`, and its filter button gives `filter`.
  const { handle, name, q, filter } = useLocalSearchParams<{ handle?: string; name?: string; q?: string; filter?: string }>();
  const { t } = useLanguage();
  const [showSearch, setShowSearch] = useState(!!q);
  const [searchText, setSearchText] = useState(q ?? '');
  const [showFilters, setShowFilters] = useState(!!filter);
  const [filters, setFilters] = useState(NO_FILTERS);
  const filterCount = countFilters(filters);

  const toggleSearch = () => {
    // A hidden search must not go on hiding products.
    if (showSearch) setSearchText('');
    setShowSearch(!showSearch);
  };

  // Tabs (All + Shopify collections) are only used when no specific collection was opened.
  const [tabs, setTabs] = useState<{ id: string; name: string }[]>([{ id: 'all', name: 'All' }]);
  const { config, refreshCount } = useAppConfig();
  const { categoryTabs, nameOverrides, allTab } = config.collections;
  const addLook = drawButton(config.buttons.quickAdd);
  const filterLook = drawButton(config.buttons.listFilter);
  const refreshControl = usePullToRefresh();
  useEffect(() => {
    if (handle) return;
    let mounted = true;
    getCategoryTabs(categoryTabs, nameOverrides)
      .then(list => {
        if (mounted) setTabs([{ id: 'all', name: 'All' }, ...list.map(t => ({ id: t.handle, name: t.name }))]);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [handle, categoryTabs, nameOverrides, refreshCount]);

  // Which collection to load: the one we were opened with, else the active tab (null = all products).
  const collectionHandle = handle ?? (activeTab === 'all' ? null : activeTab);

  // The list on screen stays there while it is refreshed.
  const shown = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    let mounted = true;
    if (shown.current !== collectionHandle) setLoading(true);
    setError(null);
    (collectionHandle ? getProductsByCollection(collectionHandle) : getAllTabProducts(allTab))
      .then(data => {
        if (!mounted) return;
        shown.current = collectionHandle;
        setProducts(data);
      })
      .catch(err => {
        if (mounted) setError(err.message ?? 'Failed to load products');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [collectionHandle, allTab, refreshCount]);

  // Colours are only needed once the filters have been opened. Without them the filter leaves colours out.
  const [colorsById, setColorsById] = useState<Map<string, string[]> | null>(null);
  const [needsColors, setNeedsColors] = useState(showFilters);
  if (showFilters && !needsColors) setNeedsColors(true);
  useEffect(() => {
    if (!needsColors) return;
    let mounted = true;
    getProductColors()
      .catch(() => new Map<string, string[]>())
      .then(colors => {
        if (mounted) setColorsById(old => (colors.size || !old ? colors : old));
      });
    return () => {
      mounted = false;
    };
  }, [needsColors, refreshCount]);

  // Tab selection is handled by loading that collection.
  const salePrice = useSalePrice(usesPrices(filters) ? products.map(p => p.variantId) : []);
  const colorsOf = (p: ShopifyProduct) => colorsById?.get(p.id) ?? [];
  const foundProducts = searchProducts(products, searchText);
  const filteredProducts = applyFilters(foundProducts, filters, p => shownPrice(p.price, salePrice(p.variantId, p.price)), colorsOf);

  // Sections added in the App Studio go above and below the products.
  const sections = useAppConfig().config.pages.category;
  const gridAt = sections.findIndex(s => s.type === 'part');
  const grid = sections[gridAt];
  const columns = grid?.type === 'part' ? grid.columns : 2;
  const small = columns >= PRODUCT_NAME_BELOW_FROM ? gridOf(width - scale(32), columns, scale(16), PRODUCT_NAME_BELOW_FROM) : null;
  const above = sections.slice(0, gridAt).filter(s => s.enabled);
  const below = sections.slice(gridAt + 1).filter(s => s.enabled);

  const handleGoBack = () => {
    router.back();
  };

  const { addItem, itemCount } = useCart();

  // Quick add from the grid: no size or add-ons chosen, so the cart line is
  // exactly the Shopify price.
  const handleQuickAdd = (product: ShopifyProduct) => {
    addItem({
      productId: product.id,
      variantId: product.variantId,
      name: product.name,
      image: product.image,
      price: product.price,
      currency: product.currency,
      size: '',
      addOns: [],
      quantity: 1,
    });
  };

  const navigateToProduct = (product: ShopifyProduct) => {
    router.push({
      pathname: '/productdetails',
      params: {
        id: product.id,
        name: product.name,
        price: product.price.toString(),
        currency: product.currency,
        description: product.description,
        image: product.image,
        variantId: product.variantId,
      },
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
            <MaterialIcons name="arrow-back-ios" size={moderateScale(24)} color={colors.text} />
          </TouchableOpacity>
          
          <Text style={styles.headerTitle} numberOfLines={1}>{t(name || (q ? 'Search' : 'Categories'))}</Text>
          
          <View style={styles.headerRight}>
            <TouchableOpacity 
              style={styles.headerIconButton}
              accessibilityLabel={t('Search')}
              onPress={toggleSearch}
            >
              <MaterialIcons name="search" size={moderateScale(24)} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerIconButton}
              accessibilityLabel={itemCount ? `${t('My Cart')}, ${itemCount}` : t('My Cart')}
              onPress={() => router.push('/cart')}
            >
              <CartIcon size={moderateScale(24)} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar (conditional) */}
        {showSearch && (
          <View style={styles.searchContainer}>
            <MaterialIcons name="search" size={moderateScale(20)} color={colors.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder={t('Search products...')}
              placeholderTextColor={colors.textSecondary}
              value={searchText}
              onChangeText={setSearchText}
              returnKeyType="search"
              autoFocus={!q}
            />
            {searchText.length > 0 && (
              <TouchableOpacity onPress={() => setSearchText('')}>
                <MaterialIcons name="close" size={moderateScale(20)} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Flower-type tabs only apply to the all-products view, not a collection */}
        {!handle && (
        <View style={styles.tabsContainer}>
          <ScrollView
            ref={tabScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsContent}
          >
            {tabs.map((tab) => (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.tab,
                  activeTab === tab.id && styles.tabActive,
                ]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === tab.id && styles.tabTextActive,
                  ]}
                >
                  {t(tab.name)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
        )}
      </View>

      {/* Product Grid (virtualised: only visible cards are rendered) */}
      <FlatList
        refreshControl={refreshControl}
        data={loading || error ? [] : filteredProducts}
        keyExtractor={(product) => product.id}
        key={columns}
        numColumns={columns}
        columnWrapperStyle={columns > 1 && { gap: small?.gap ?? scale(16) }}
        showsVerticalScrollIndicator={false}
        initialNumToRender={columns > 4 ? 10 : 6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews
        contentContainerStyle={[
          styles.gridContainer,
          { gap: scale(16), paddingBottom: insets.bottom + verticalScale(100) },
        ]}
        ListHeaderComponent={above.length ? <PageSections sections={above} /> : undefined}
        ListHeaderComponentStyle={{ marginBottom: -scale(16) }}
        ListFooterComponent={below.length ? <PageSections sections={below} /> : undefined}
        ListEmptyComponent={
          loading ? (
            <View style={styles.stateContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.stateText}>{t('Loading flowers…')}</Text>
            </View>
          ) : error ? (
            <View style={styles.stateContainer}>
              <MaterialIcons name="error-outline" size={moderateScale(40)} color={colors.primary} />
              <Text style={styles.stateText}>{t(error)}</Text>
            </View>
          ) : (
            <View style={styles.stateContainer}>
              <MaterialIcons name="local-florist" size={moderateScale(40)} color={colors.textSecondary} />
              <Text style={styles.stateText}>{t('No products found')}</Text>
            </View>
          )
        }
        renderItem={({ item: product }) => small ? (
          <SmallProductCard
            product={product}
            grid={small}
            scale={moderateScale}
            addLook={addLook}
            wished={wishlist.has(product.id)}
            onWish={() => wishlist.toggle(product.id)}
            onAdd={() => handleQuickAdd(product)}
            onOpen={() => navigateToProduct(product)}
          />
        ) : (
          <TouchableOpacity
            style={[styles.productCard, columns === 1 && styles.productCardLarge]}
            activeOpacity={0.9}
            onPress={() => navigateToProduct(product)}
          >
            <ImageBackground
              source={{ uri: product.image }}
              style={styles.productImage}
              imageStyle={styles.productImageStyle}
            >
              <LinearGradient
                colors={['transparent', 'transparent', 'rgba(0,0,0,0.7)']}
                locations={[0, 0.4, 1]}
                style={styles.productGradient}
              >
                <SaleBadge variantId={product.variantId} price={product.price} top={scale(12)} left={scale(12)} fontSize={moderateScale(11)} />

                {/* Wishlist Button */}
                <TouchableOpacity
                  style={styles.wishlistButton}
                  accessibilityLabel={t('Wishlist')}
                  onPress={() => wishlist.toggle(product.id)}
                >
                  <MaterialIcons
                    name={wishlist.has(product.id) ? 'favorite' : 'favorite-border'}
                    size={moderateScale(20)}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>

                {/* Add to Cart Button */}
                <TouchableOpacity
                  style={[
                    styles.addToCartButton,
                    {
                      width: addLook.px(moderateScale(40)),
                      height: addLook.px(moderateScale(40)),
                      borderRadius: addLook.radius(moderateScale(20)),
                      backgroundColor: addLook.fill,
                    },
                  ]}
                  hitSlop={addLook.touch(moderateScale(40))}
                  accessibilityLabel={t('Add to Cart')}
                  onPress={() => handleQuickAdd(product)}
                >
                  <MaterialIcons name="add" size={addLook.px(moderateScale(24))} color={addLook.ink} />
                </TouchableOpacity>

                {/* Product Info. Margin, not padding: it must not lie over the + and take its taps. */}
                <View style={{ marginRight: addLook.px(moderateScale(40)) + moderateScale(10) }}>
                  <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
                  <Price
                    variantId={product.variantId}
                    price={product.price}
                    currency={product.currency}
                    style={styles.productPrice}
                    oldColor="rgba(255, 255, 255, 0.8)"
                  />
                </View>
              </LinearGradient>
            </ImageBackground>
          </TouchableOpacity>
        )}
      />

      {/* Floating Filter Button */}
      <TouchableOpacity
        style={[
          styles.filterFab,
          {
            bottom: insets.bottom + verticalScale(90),
            paddingHorizontal: filterLook.px(scale(filterLook.label ? 14 : 11)),
            paddingVertical: filterLook.px(verticalScale(filterLook.label ? 10 : 11)),
            borderRadius: filterLook.radius(moderateScale(22)),
            backgroundColor: filterLook.fill,
            ...filterLook.shadow,
          },
        ]}
        hitSlop={filterLook.touch(moderateScale(36))}
        accessibilityLabel={t('Sort and filter')}
        onPress={() => setShowFilters(true)}
      >
        <MaterialIcons name="tune" size={filterLook.px(moderateScale(filterLook.label ? 18 : 22))} color={filterLook.ink} />
        {(filterLook.label || filterCount > 0) && (
          <Text style={[styles.filterFabText, { fontSize: filterLook.px(moderateScale(13)), color: filterLook.ink }]}>
            {[filterLook.label && t('Filter'), filterCount > 0 && `(${filterCount})`].filter(Boolean).join(' ')}
          </Text>
        )}
      </TouchableOpacity>
      <FilterSheet
        visible={showFilters}
        filters={filters}
        flowers={showFilters ? choicesIn(foundProducts, flowersOf, filters.flowers) : []}
        colors={colorsById && choicesIn(foundProducts, colorsOf, filters.colors)}
        count={loading || error ? null : filteredProducts.length}
        onChange={setFilters}
        onClose={() => setShowFilters(false)}
      />

      {/* Bottom Navigation */}
      <View style={[styles.bottomNav, { paddingBottom: insets.bottom + verticalScale(8) }]}>
        <TouchableOpacity style={styles.navItem} onPress={handleGoBack}>
          <MaterialIcons name="home" size={moderateScale(24)} color={colors.textSecondary} />
          <Text style={styles.navLabel}>{t('Home')}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem}>
          <MaterialIcons name="grid-view" size={moderateScale(24)} color={colors.primary} />
          <Text style={[styles.navLabel, styles.navLabelActive]}>{t('Categories')}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/wishlist')}>
          <MaterialIcons name="favorite-border" size={moderateScale(24)} color={colors.textSecondary} />
          <Text style={styles.navLabel}>{t('Wishlist')}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => router.push('/profile')}>
          <MaterialIcons name="person-outline" size={moderateScale(24)} color={colors.textSecondary} />
          <Text style={styles.navLabel}>{t('Profile')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    backgroundColor: 'rgba(248, 246, 247, 0.9)',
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
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(12),
  },
  backButton: {
    width: moderateScale(48),
    height: moderateScale(48),
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: moderateScale(18),
    fontWeight: '700',
    color: '#1b0d15',
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  headerIconButton: {
    width: moderateScale(40),
    height: moderateScale(40),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: moderateScale(12),
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: scale(16),
    marginBottom: verticalScale(12),
    paddingHorizontal: scale(12),
    borderRadius: moderateScale(12),
    height: verticalScale(44),
  },
  searchInput: {
    flex: 1,
    fontSize: moderateScale(14),
    color: '#1b0d15',
    marginLeft: scale(8),
  },
  tabsContainer: {
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  tabsContent: {
    paddingHorizontal: scale(16),
    gap: scale(32),
  },
  tab: {
    paddingVertical: verticalScale(16),
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#d60407',
  },
  tabText: {
    fontSize: moderateScale(14),
    fontWeight: '700',
    color: '#6b6b6b',
  },
  tabTextActive: {
    color: '#d60407',
  },
  gridContainer: {
    padding: scale(16),
  },
  stateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(60),
    gap: verticalScale(12),
  },
  stateText: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#6b6b6b',
    textAlign: 'center',
    paddingHorizontal: scale(24),
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: scale(16),
  },
  productCard: {
    width: (width - scale(32) - scale(16)) / 2 - 1,
    aspectRatio: 3 / 4,
    borderRadius: moderateScale(16),
    overflow: 'hidden',
  },
  productCardLarge: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  productImage: {
    flex: 1,
  },
  productImageStyle: {
    borderRadius: moderateScale(16),
  },
  productGradient: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: scale(12),
  },
  wishlistButton: {
    position: 'absolute',
    top: scale(12),
    right: scale(12),
    width: moderateScale(32),
    height: moderateScale(32),
    borderRadius: moderateScale(16),
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addToCartButton: {
    position: 'absolute',
    bottom: scale(12),
    right: scale(12),
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  productName: {
    fontSize: moderateScale(14),
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: verticalScale(2),
  },
  productPrice: {
    fontSize: moderateScale(12),
    color: 'rgba(255, 255, 255, 0.9)',
  },
  filterFab: {
    position: 'absolute',
    right: scale(16),
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    ...Platform.select({
      ios: {
        shadowColor: '#d60407',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  filterFabText: {
    fontWeight: '700',
  },
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    backgroundColor: '#f8f6f7',
    borderTopWidth: 1,
    borderTopColor: '#f3e7ee',
    paddingHorizontal: scale(16),
    paddingTop: verticalScale(8),
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: verticalScale(4),
  },
  navLabel: {
    fontSize: moderateScale(12),
    fontWeight: '500',
    color: '#6b6b6b',
  },
  navLabelActive: {
    color: '#d60407',
  },
});
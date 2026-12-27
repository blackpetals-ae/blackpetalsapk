import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  type ScrollViewInstance,
  TextInput,
  type TextInputInstance,
  TouchableOpacity,
  Dimensions,
  Platform,
  ActivityIndicator,
  StatusBar,
  Animated,
  Easing,
  Image,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CartIcon } from '../../components/cart-icon';
import { HomeSections } from '../../components/home/HomeSections';
import { iconName } from '../../components/home/icon-name';
import type { MenuItem } from '../../lib/appControls';
import { useAppConfig } from '../../lib/appConfigContext';
import { drawButton, readableOn, tooLightOnWhite } from '../../lib/buttons';
import { useAuth } from '../../lib/auth';
import { useCart } from '../../lib/cart';
import { usePullToRefresh } from '../../lib/usePullToRefresh';
import type { AppLink } from '../../lib/homeLayout';
import { openLink, openUrl, supportUrls, titleOf } from '../../lib/links';
import { useLanguage } from '../../lib/language';
import { useNotices } from '../../lib/notices';
import { getCollections, type ShopifyCollection } from '../../lib/shopify';
import { useVoiceSearch } from '../../lib/speech';


const { width, height } = Dimensions.get('window');

// Responsive scaling
const guidelineBaseWidth = 375;
const guidelineBaseHeight = 812;
const scale = (size: number) => (width / guidelineBaseWidth) * size;
const verticalScale = (size: number) => (height / guidelineBaseHeight) * size;
const moderateScale = (size: number, factor = 0.5) =>
  size + (scale(size) - size) * factor;

// Wide enough for the longest menu name, and never most of a large screen.
const drawerWidth = Math.min(width * 0.72, moderateScale(290));

// Always use light theme colors (app default)
const colors = {
  primary: '#d60407',
  background: '#fafafa',
  cardBg: '#FFFFFF',
  text: '#1c0d15',
  textSecondary: '#6b6b6b',
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { config, ready, refreshCount } = useAppConfig();
  const refreshControl = usePullToRefresh();
  const [searchText, setSearchText] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collections, setCollections] = useState<ShopifyCollection[]>([]);

  useEffect(() => {
    let mounted = true;
    getCollections()
      .then(data => {
        if (mounted && data.length) setCollections(data);
      })
      .catch(err => {
        // The category grid then shows its fallback pictures.
        console.warn('[shopify] getCollections failed:', String(err));
      });
    return () => {
      mounted = false;
    };
  }, [refreshCount]);

  const headerLook = drawButton(config.buttons.header);
  const filterLook = drawButton(config.buttons.homeFilter);
  const customLook = drawButton(config.buttons.custom);
  const headerButton = [
    styles.headerButton,
    {
      width: headerLook.px(moderateScale(40)),
      height: headerLook.px(moderateScale(40)),
      borderRadius: headerLook.radius(moderateScale(20)),
    },
  ];

  const { language, t } = useLanguage();
  const { hasNew } = useNotices();
  const { itemCount } = useCart();
  const cartLabel = itemCount ? `${t('My Cart')}, ${itemCount}` : t('My Cart');
  const { customer, signOut } = useAuth();
  const scroll = useRef<ScrollViewInstance>(null);

  const search = (text: string) => {
    const q = text.trim();
    if (q) router.push({ pathname: '/category', params: { q } });
    else searchInput.current?.focus();
  };

  const searchInput = useRef<TextInputInstance>(null);
  const [searchHint, setSearchHint] = useState('');
  const voice = useVoiceSearch(language, {
    onText: setSearchText,
    onDone: search,
    onUnavailable: () => {
      setSearchHint('Tap the microphone on your keyboard and speak.');
      searchInput.current?.focus();
    },
    onProblem: setSearchHint,
  });

  const callUrl = supportUrls(config.support).phone;
  const searchHeight = verticalScale(config.homeTop.searchHeight);
  const micSize = Math.min(moderateScale(36), searchHeight - moderateScale(8));

  const open = (link: AppLink) => openLink(link, config.support, titleOf(config, collections));

  const menuColor = config.sideMenu.color || colors.primary;
  const menuInk = readableOn(menuColor);
  // The same color on the white part of the menu, unless it can't be read there.
  const menuAccent = tooLightOnWhite(menuColor) ? colors.text : menuColor;

  // 0 is closed, 1 is open.
  const [drawerAnim] = useState(() => new Animated.Value(0));
  const slideDrawer = (toValue: 0 | 1) =>
    Animated.timing(drawerAnim, {
      toValue,
      duration: toValue ? 280 : 200,
      easing: toValue ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: true,
    });

  // Once the menu is on screen, so its first drawing doesn't eat into the slide.
  useEffect(() => {
    if (drawerOpen) slideDrawer(1).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen]);

  const openDrawer = () => setDrawerOpen(true);
  const closeDrawer = () => slideDrawer(0).start(() => setDrawerOpen(false));

  const handleMenuPress = (item: MenuItem) => {
    closeDrawer();
    // "Home" only closes the menu: this is the home screen.
    if (item.id !== 'home' && item.link.type !== 'none') setTimeout(() => open(item.link), 220);
  };

  // Custom bouquets are agreed in a chat with the shop.
  const askForCustomBouquet = () => {
    const { whatsapp } = supportUrls(config.support);
    if (whatsapp) openUrl(`${whatsapp}?text=${encodeURIComponent(t('Hello, I would like to order a custom bouquet.'))}`);
    else open({ type: 'support' });
  };

  const signInOrOut = async () => {
    closeDrawer();
    if (customer) await signOut();
    router.push('/signin');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={drawerOpen && menuInk === '#FFFFFF' ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
      
      {/* Top Navigation Bar */}
      <View style={[styles.header, { paddingTop: insets.top + verticalScale(8) }]}>
        <View style={styles.headerContent}>
          <View style={styles.headerLeft}>
            <TouchableOpacity style={headerButton} hitSlop={headerLook.touch(moderateScale(40))} accessibilityLabel={t('Menu')} onPress={openDrawer}>
              <MaterialIcons name="menu" size={headerLook.px(moderateScale(24))} color={headerLook.fill} />
            </TouchableOpacity>
            <View style={styles.brandContainer}>
              <Text style={[styles.brandName, { color: config.homeTop.titleColor || colors.primary }]} numberOfLines={2}>{config.brand.appName}</Text>
              {!!config.brand.headerLocation && (
                <View style={styles.locationContainer}>
                  <MaterialIcons name="location-on" size={moderateScale(12)} color={colors.textSecondary} />
                  <Text style={styles.locationText}>{t(config.brand.headerLocation)}</Text>
                </View>
              )}
            </View>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={headerButton} hitSlop={headerLook.touch(moderateScale(40))}
              accessibilityLabel={t('Notifications')}
              onPress={() => router.push('/notifications')}
            >
              <MaterialIcons name="notifications" size={headerLook.px(moderateScale(24))} color={headerLook.fill} />
              {hasNew && <View style={styles.notificationDot} />}
            </TouchableOpacity>
            <TouchableOpacity style={headerButton} hitSlop={headerLook.touch(moderateScale(40))} accessibilityLabel={cartLabel} onPress={() => router.push('/cart')}>
              <CartIcon size={headerLook.px(moderateScale(24))} color={headerLook.fill} />
            </TouchableOpacity>
            {!!callUrl && (
              <TouchableOpacity style={headerButton} hitSlop={headerLook.touch(moderateScale(40))} accessibilityLabel={t('Call us')} onPress={() => openUrl(callUrl)}>
                <MaterialIcons name="call" size={headerLook.px(moderateScale(24))} color={headerLook.fill} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Main Content */}
      <ScrollView
        ref={scroll}
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + verticalScale(100) },
        ]}
      >
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={[styles.searchInputContainer, { height: searchHeight, borderRadius: searchHeight / 2 }]}>
            <TouchableOpacity style={styles.searchIcon} hitSlop={10} accessibilityLabel={t('Search')} onPress={() => search(searchText)}>
              <MaterialIcons name="search" size={moderateScale(24)} color={colors.primary} />
            </TouchableOpacity>
            <TextInput
              ref={searchInput}
              style={styles.searchInput}
              placeholder={t(voice.listening ? 'Listening...' : 'Search flowers...')}
              placeholderTextColor="#9ca3af"
              value={searchText}
              onChangeText={text => {
                setSearchText(text);
                setSearchHint('');
              }}
              returnKeyType="search"
              onSubmitEditing={() => search(searchText)}
            />
            <TouchableOpacity
              style={[styles.micButton, { width: micSize, height: micSize, borderRadius: micSize / 2 }, voice.listening && styles.micButtonActive]}
              hitSlop={8}
              accessibilityLabel={t(voice.listening ? 'Stop listening' : 'Search by voice')}
              onPress={() => {
                setSearchHint('');
                voice.toggle();
              }}
            >
              <MaterialIcons name="mic" size={moderateScale(24)} color={voice.listening ? '#FFFFFF' : colors.primary} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[
              styles.filterButton,
              {
                width: filterLook.px(moderateScale(44)),
                height: filterLook.px(moderateScale(44)),
                borderRadius: filterLook.radius(moderateScale(22)),
                backgroundColor: filterLook.fill,
                ...filterLook.shadow,
              },
            ]}
            hitSlop={filterLook.touch(moderateScale(44))}
            accessibilityLabel={t('Sort and filter')}
            onPress={() => router.push({ pathname: '/category', params: { filter: '1', ...(searchText.trim() && { q: searchText.trim() }) } })}
          >
            <MaterialIcons name="tune" size={filterLook.px(moderateScale(20))} color={filterLook.ink} />
          </TouchableOpacity>
        </View>

        {!!searchHint && <Text style={styles.searchHint}>{t(searchHint)}</Text>}

        {ready ? (
          <HomeSections sections={config.sections} config={config} collections={collections} onOpen={open} />
        ) : (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: verticalScale(60) }} />
        )}
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={[styles.bottomNav, { paddingBottom: insets.bottom + verticalScale(8) }]}>
        <View style={styles.bottomNavContainer}>
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => scroll.current?.scrollTo({ y: 0 })}
          >
            <MaterialIcons
              name="home"
              size={moderateScale(28)}
              color={colors.primary}
            />
            <Text style={[styles.navLabel, styles.navLabelActive]}>{t('Home')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => router.push('/category')}
          >
            <MaterialIcons
              name="category"
              size={moderateScale(28)}
              color="rgba(158, 71, 118, 0.5)"
            />
            <Text style={styles.navLabel}>{t('Catalog')}</Text>
          </TouchableOpacity>

          {/* Central Action Button */}
          <View style={[styles.centralButtonContainer, { marginTop: -customLook.px(verticalScale(40)) }]}>
            <TouchableOpacity
              style={[
                styles.centralButton,
                {
                  width: customLook.px(moderateScale(72)),
                  height: customLook.px(moderateScale(72)),
                  borderRadius: customLook.radius(moderateScale(36)),
                  backgroundColor: customLook.fill,
                  ...customLook.shadow,
                },
              ]}
              accessibilityLabel={t('Custom Bouquet')}
              onPress={askForCustomBouquet}
            >
              <MaterialIcons name="add-circle" size={customLook.px(moderateScale(36))} color={customLook.ink} />
            </TouchableOpacity>
            <Text style={styles.centralButtonLabel}>{t('Custom')}</Text>
          </View>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => router.push('/myorders')}
          >
            <MaterialIcons
              name="receipt-long"
              size={moderateScale(28)}
              color="rgba(158, 71, 118, 0.5)"
            />
            <Text style={styles.navLabel}>{t('Orders')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => router.push('/profile')}
          >
            <MaterialIcons
              name="person"
              size={moderateScale(28)}
              color="rgba(158, 71, 118, 0.5)"
            />
            <Text style={styles.navLabel}>{t('Profile')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Drawer Menu. Last, so it is drawn on top of the rest of the screen. */}
      {drawerOpen && (
        <View style={StyleSheet.absoluteFill}>
          <TouchableWithoutFeedback onPress={closeDrawer}>
            <Animated.View
              style={[
                styles.drawerOverlay,
                { opacity: drawerAnim },
              ]}
            />
          </TouchableWithoutFeedback>
          <Animated.View
            style={[
              styles.drawer,
              { transform: [{ translateX: drawerAnim.interpolate({ inputRange: [0, 1], outputRange: [-drawerWidth, 0] }) }] },
            ]}
          >
            {/* Drawer Header */}
            <View style={[styles.drawerHeader, { backgroundColor: menuColor, paddingTop: insets.top + verticalScale(16) }]}>
              <Image
                source={require('../../assets/images/logo.png')}
                style={styles.drawerLogo}
                tintColor={menuInk}
                resizeMode="contain"
              />
              <Text style={[styles.drawerBrandName, { color: menuInk }]} numberOfLines={1}>{config.brand.appName}</Text>
              {!!config.brand.drawerTagline && (
                <Text style={[styles.drawerTagline, { color: menuInk }]} numberOfLines={2}>{t(config.brand.drawerTagline)}</Text>
              )}
            </View>

            {/* Menu Items */}
            <ScrollView style={styles.drawerContent} contentContainerStyle={styles.drawerList} showsVerticalScrollIndicator={false}>
              {config.menu.filter(item => item.enabled && (item.id === 'home' || item.link.type !== 'none')).map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.drawerMenuItem,
                    item.id === 'home' && { backgroundColor: `${menuAccent}14` },
                  ]}
                  onPress={() => handleMenuPress(item)}
                >
                  <MaterialIcons
                    name={iconName(item.icon)}
                    size={moderateScale(22)}
                    color={item.id === 'home' ? menuAccent : colors.text}
                  />
                  <Text
                    style={[
                      styles.drawerMenuText,
                      item.id === 'home' && { color: menuAccent, fontWeight: '700' },
                    ]}
                    numberOfLines={1}
                  >
                    {t(item.label)}
                  </Text>
                  {!!item.badge && (
                    <View style={[styles.newBadge, { backgroundColor: menuColor }]}>
                      <Text style={[styles.newBadgeText, { color: menuInk }]}>{t(item.badge)}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Drawer Footer */}
            <View style={[styles.drawerFooter, { paddingBottom: insets.bottom + verticalScale(8) }]}>
              <TouchableOpacity style={styles.drawerMenuItem} onPress={signInOrOut}>
                <MaterialIcons name={customer ? 'logout' : 'login'} size={moderateScale(22)} color={menuAccent} />
                <Text style={[styles.drawerMenuText, { color: menuAccent }]}>{t(customer ? 'Sign Out' : 'Sign in')}</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    backgroundColor: 'rgba(255, 245, 247, 0.9)',
    paddingHorizontal: scale(16),
    paddingBottom: verticalScale(12),
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(214, 4, 7, 0.1)',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // The shop name gives way, so the buttons on the right always fit.
  headerLeft: {
    flex: 1,
    marginRight: scale(8),
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(12),
  },
  headerButton: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  brandContainer: {
    flex: 1,
    gap: verticalScale(2),
  },
  brandName: {
    fontSize: moderateScale(15),
    lineHeight: moderateScale(18),
    fontWeight: '800',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(2),
  },
  locationText: {
    fontSize: moderateScale(10),
    fontWeight: '700',
    color: 'rgba(28, 13, 21, 0.6)',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  notificationDot: {
    position: 'absolute',
    top: moderateScale(8),
    right: moderateScale(8),
    width: moderateScale(8),
    height: moderateScale(8),
    borderRadius: moderateScale(4),
    backgroundColor: '#d60407',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: scale(16),
    paddingTop: verticalScale(16),
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(12),
    marginBottom: verticalScale(20),
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: scale(16),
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
  searchIcon: {
    marginRight: scale(8),
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    // Android's own padding would cut the text in a low search bar.
    paddingVertical: 0,
    fontSize: moderateScale(16),
    color: '#1c0d15',
  },
  micButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButtonActive: {
    backgroundColor: '#d60407',
  },
  searchHint: {
    fontSize: moderateScale(13),
    color: '#6b6b6b',
    marginTop: -verticalScale(8),
    marginBottom: verticalScale(16),
  },
  filterButton: {
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#d60407',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: scale(24),
  },
  bottomNavContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: moderateScale(32),
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(8),
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(4),
  },
  navLabel: {
    fontSize: moderateScale(9),
    fontWeight: '700',
    color: 'rgba(158, 71, 118, 0.5)',
    textTransform: 'uppercase',
    marginTop: verticalScale(2),
  },
  navLabelActive: {
    color: '#d60407',
  },
  centralButtonContainer: {
    alignItems: 'center',
  },
  centralButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#fafafa',
    ...Platform.select({
      ios: {
        shadowColor: '#d60407',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  centralButtonLabel: {
    fontSize: moderateScale(10),
    fontWeight: '700',
    color: '#d60407',
    textTransform: 'uppercase',
    marginTop: verticalScale(4),
    letterSpacing: 0.5,
  },
  // Drawer styles
  drawerOverlay: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 100,
  },
  drawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: drawerWidth,
    backgroundColor: '#FFFFFF',
    borderTopRightRadius: moderateScale(20),
    borderBottomRightRadius: moderateScale(20),
    zIndex: 101,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 4, height: 0 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
      },
      android: {
        elevation: 16,
      },
    }),
  },
  drawerHeader: {
    borderTopRightRadius: moderateScale(20),
    paddingHorizontal: scale(20),
    paddingBottom: verticalScale(14),
  },
  drawerLogo: {
    width: moderateScale(124),
    height: moderateScale(60),
  },
  drawerBrandName: {
    fontSize: moderateScale(16),
    fontWeight: '800',
    marginTop: verticalScale(8),
  },
  drawerTagline: {
    fontSize: moderateScale(12),
    opacity: 0.85,
    marginTop: verticalScale(2),
  },
  drawerContent: {
    flex: 1,
  },
  drawerList: {
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(8),
  },
  drawerMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(9),
    borderRadius: moderateScale(12),
    gap: scale(12),
  },
  drawerMenuText: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: '#1c0d15',
    flex: 1,
  },
  newBadge: {
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(2),
    borderRadius: moderateScale(10),
  },
  newBadgeText: {
    fontSize: moderateScale(9),
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  drawerFooter: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(28, 13, 21, 0.08)',
    paddingHorizontal: scale(8),
    paddingTop: verticalScale(8),
  },
});

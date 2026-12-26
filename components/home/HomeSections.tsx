// The sections of the home screen, drawn in the order set in the App Studio.

import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  ImageBackground,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { collectionName, type AppConfig } from '../../lib/appConfig';
import { useAppConfig } from '../../lib/appConfigContext';
import { isLive, type AppLink, type HomeSection, type Slide } from '../../lib/homeLayout';
import { formatPrice, getProductsByCollection, thumb, type ShopifyCollection, type ShopifyProduct } from '../../lib/shopify';
import { iconName } from './icon-name';

const { width, height } = Dimensions.get('window');
const scale = (size: number) => (width / 375) * size;
const verticalScale = (size: number) => (height / 812) * size;
const moderateScale = (size: number, factor = 0.5) => size + (scale(size) - size) * factor;

const SLIDE_WIDTH = width - scale(32);
const SLIDE_MS = 5000;

type Props = {
  config: AppConfig;
  collections: ShopifyCollection[];
  onOpen: (link: AppLink) => void;
};
type SectionOf<T extends HomeSection['type']> = Extract<HomeSection, { type: T }>;

export function HomeSections(props: Props) {
  return props.config.sections
    .filter(section => section.enabled)
    .map(section => <Section key={section.id} section={section} {...props} />);
}

function Section({ section, ...props }: Props & { section: HomeSection }) {
  switch (section.type) {
    case 'announcement':
      return <Announcement section={section} {...props} />;
    case 'slider':
      return <Slider section={section} {...props} />;
    case 'quickActions':
      return <QuickActions {...props} />;
    case 'categories':
      return <Categories section={section} {...props} />;
    case 'offers':
      return <Offers section={section} {...props} />;
    case 'products':
      return <ProductRow section={section} {...props} />;
  }
}

function Block({ title, onSeeAll, children }: { title: string; onSeeAll?: () => void; children: React.ReactNode }) {
  return (
    <View style={styles.sectionContainer}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleContainer}>
          <View style={styles.sectionDot} />
          <Text style={styles.sectionTitle}>{title}</Text>
        </View>
        {onSeeAll && (
          <TouchableOpacity onPress={onSeeAll}>
            <Text style={styles.seeAllText}>See All</Text>
          </TouchableOpacity>
        )}
      </View>
      {children}
    </View>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowContent}>
      {children}
    </ScrollView>
  );
}

function Announcement({ section, onOpen }: Props & { section: SectionOf<'announcement'> }) {
  if (!section.text) return null;
  return (
    <TouchableOpacity
      style={[styles.announcement, { backgroundColor: section.color }]}
      activeOpacity={0.9}
      disabled={section.link.type === 'none'}
      onPress={() => onOpen(section.link)}
    >
      <MaterialIcons name="local-offer" size={moderateScale(16)} color="#FFFFFF" />
      <Text style={styles.announcementText}>{section.text}</Text>
    </TouchableOpacity>
  );
}

function Slider({ section, onOpen }: Props & { section: SectionOf<'slider'> }) {
  const slides = section.slides.filter(slide => isLive(slide));
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);

  // Starts again after every change of slide, so a swipe gets its full time too.
  useEffect(() => {
    if (!section.autoplay || count < 2) return;
    const timer = setTimeout(() => {
      const next = (index + 1) % count;
      scroller.current?.scrollTo({ x: next * SLIDE_WIDTH, animated: true });
      setIndex(next);
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [section.autoplay, count, index]);

  if (!count) return null;
  return (
    <View style={styles.sliderContainer}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        scrollEnabled={count > 1}
        showsHorizontalScrollIndicator={false}
        style={styles.bannerContainer}
        onMomentumScrollEnd={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / SLIDE_WIDTH))}
      >
        {slides.map(slide => (
          <Banner key={slide.id} slide={slide} onOpen={onOpen} />
        ))}
      </ScrollView>
      {count > 1 && (
        <View style={styles.dots}>
          {slides.map((slide, i) => (
            <View key={slide.id} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
      )}
    </View>
  );
}

function Banner({ slide, onOpen }: { slide: Slide; onOpen: Props['onOpen'] }) {
  return (
    <TouchableOpacity activeOpacity={0.95} disabled={slide.link.type === 'none'} onPress={() => onOpen(slide.link)}>
      <ImageBackground source={{ uri: thumb(slide.image, 1000) }} style={styles.banner} imageStyle={styles.bannerImage}>
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={styles.bannerGradient}>
          {!!slide.badge && (
            <View style={styles.offerBadge}>
              <Text style={styles.offerBadgeText}>{slide.badge}</Text>
            </View>
          )}
          {!!slide.title && <Text style={styles.bannerTitle}>{slide.title}</Text>}
          {!!slide.subtitle && <Text style={styles.bannerSubtitle}>{slide.subtitle}</Text>}
          {!!slide.button && (
            <View style={styles.shopNowButton}>
              <Text style={styles.shopNowText}>{slide.button}</Text>
            </View>
          )}
        </LinearGradient>
      </ImageBackground>
    </TouchableOpacity>
  );
}

function QuickActions({ config, onOpen }: Props) {
  const actions = config.quickActions.filter(action => action.enabled);
  if (!actions.length) return null;
  return (
    <Block title="Quick Actions">
      <Row>
        {actions.map(action => (
          <TouchableOpacity key={action.id} activeOpacity={0.8} onPress={() => onOpen(action.link)}>
            <LinearGradient
              colors={action.colors}
              style={[styles.quickActionCard, { shadowColor: action.colors[0] }]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <MaterialIcons name={iconName(action.icon)} size={moderateScale(28)} color="#FFFFFF" />
              <View>
                <Text style={styles.quickActionText}>{action.label}</Text>
                {!!action.subtitle && <Text style={styles.quickActionSubtext}>{action.subtitle}</Text>}
              </View>
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </Row>
    </Block>
  );
}

// Shown while the live collections load, or if they can't be loaded.
const fallbackCategories = [
  {
    name: 'Roses',
    items: '120+ Items',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA2BEnO0vCg5twhOAmP0ypFsAihbQu0IJtRd5DNnkHPKAj99lkdTDjwzkhPvOUjTs_JkPys6DXxBHdqGI6uBkRk5eSjfkHl9hyjBRvVohkqyOaGsnMbe40B80Vw8lO0Ul64Zje78E5nkV87mBU75MRduu7klreQjBF7ICASWIo_FNN2YL_H2VlhCVBwDK0PAzy3hD7esG3fevOsdLXTmnv8E_baa5yCgQiG9H9nacrQYVtmTS_kn9yt_SIxOYUXd5qq3iVdhGY7zOU',
  },
  {
    name: 'Lilies',
    items: '85+ Items',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuC3EdKQkennaXNox_PkTvbO6II9ftfGj7U0N9UERhHw0njzYvzYnGKKWYD2hGoXQ3iVfgZeKrKWwdTAMyMqKrdtk4x6F5umx8oC18Akg-ow2Nh0PwVe3r81b6DYQhcq3ELsH8uZHw31SxswHufA4_WgFMd3r1XXNRI5nFwm1SSztWWqCjbbBq6KnKlOOhjL2MaKkDMq53Sao-Kv73Ezl-uggzNk_3Zs5zAjHEMNUgds0nRDg4BfOyp4UtJ4UKxFJosYZtQmtZGjM_o',
  },
  {
    name: 'Sunflowers',
    items: '42+ Items',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDCDb7IO16p4Vio5uWs2Iy6JOqfENHRFaUJFVwiHczi5LC0BmCnBNJc-aqPxNGWeTkD0ly2aQzAARgmmjs9AGKzqQwjvah3Whr2l9oRhdJaQlP_QxdPWwNqJ70PC3nz0HR7FQzgfMkWmJWZdr4z454_Q_5Cwh5HJU4--VEBjVpfWEh36zVeuqOdwZlviEd80QmcO4frHnjJ_wKMk-riTiF6aVR0Ido35GRQMzAE_fRUULpim75wVx7Ea8ruw518y6DF5ypLIit8yvE',
  },
  {
    name: 'Tulips',
    items: '64+ Items',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuB4N6jBi3nIhMjEsxn9cUwi4KItI7E6G2j_kK5WHEID30aeJZ13lhxACkLtjn78lQMRKRt6qnVfwWkYZ5UXOEMCSXx8elSBzYpKNXNyQjzTPd5a2XlRxxun3rV572LoZN2ioo6dbQThV1k1HlVzo_7Ucr7oqqKcqi8MsXHAaRpG0oP2xy3oIai7tzlMhGqL9BttmLrxpQ9In4Ub5-WB3EoVYljD3wszAvV0giaryPzevE3TPQ8RYX2M5KGVbyX0zTAetR5eaUtHAgs',
  },
];

function Categories({ section, config, collections, onOpen }: Props & { section: SectionOf<'categories'> }) {
  const cards =
    section.source === 'custom'
      ? section.items.map(card => {
          const { link } = card;
          const collection = link.type === 'collection' ? collections.find(c => c.handle === link.value) : undefined;
          return { ...card, image: card.image ? thumb(card.image) : (collection?.image ?? '') };
        })
      : collections.length > 0
        ? collections.map(c => ({
            id: c.handle,
            name: collectionName(config, c),
            subtitle: c.items,
            image: c.image,
            link: { type: 'collection', value: c.handle } as AppLink,
          }))
        : fallbackCategories.map(c => ({
            id: c.name,
            name: c.name,
            subtitle: c.items,
            image: c.image,
            link: { type: 'screen', value: '/category' } as AppLink,
          }));
  if (!cards.length) return null;

  return (
    <Block title={section.title} onSeeAll={() => router.push('/collections?type=all' as any)}>
      <View style={styles.categoriesGrid}>
        {cards.map(card => (
          <TouchableOpacity key={card.id} style={styles.categoryCard} activeOpacity={0.9} onPress={() => onOpen(card.link)}>
            <ImageBackground
              source={card.image ? { uri: card.image } : undefined}
              style={styles.categoryImage}
              imageStyle={styles.categoryImageStyle}
            >
              <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.categoryGradient}>
                <Text style={styles.categoryName}>{card.name}</Text>
                {!!card.subtitle && <Text style={styles.categoryItems}>{card.subtitle}</Text>}
              </LinearGradient>
            </ImageBackground>
          </TouchableOpacity>
        ))}
      </View>
    </Block>
  );
}

function Offers({ section, onOpen }: Props & { section: SectionOf<'offers'> }) {
  const offers = section.items.filter(offer => isLive(offer));
  if (!offers.length) return null;
  return (
    <Block title={section.title}>
      <Row>
        {offers.map(offer => (
          <TouchableOpacity
            key={offer.id}
            style={[styles.offerCard, { backgroundColor: offer.color }]}
            activeOpacity={0.9}
            disabled={offer.link.type === 'none'}
            onPress={() => onOpen(offer.link)}
          >
            <View style={styles.offerBody}>
              <View>
                <Text style={styles.offerTitle} numberOfLines={2}>{offer.title}</Text>
                {!!offer.subtitle && <Text style={styles.offerSubtitle} numberOfLines={1}>{offer.subtitle}</Text>}
              </View>
              {!!offer.code && (
                <View style={styles.offerCode}>
                  <Text style={styles.offerCodeText} selectable>{offer.code}</Text>
                </View>
              )}
            </View>
            {!!offer.image && <Image source={{ uri: thumb(offer.image, 400) }} style={styles.offerImage} />}
          </TouchableOpacity>
        ))}
      </Row>
    </Block>
  );
}

function ProductRow({ section, onOpen }: Props & { section: SectionOf<'products'> }) {
  const { collection, limit } = section;
  const { refreshCount } = useAppConfig();
  const [products, setProducts] = useState<ShopifyProduct[]>([]);

  useEffect(() => {
    if (!collection) return;
    let mounted = true;
    getProductsByCollection(collection, limit)
      .then(list => mounted && setProducts(list))
      .catch(err => console.warn('[shopify] product row failed:', String(err)));
    return () => {
      mounted = false;
    };
  }, [collection, limit, refreshCount]);

  if (!products.length) return null;
  return (
    <Block title={section.title} onSeeAll={() => onOpen({ type: 'collection', value: collection })}>
      <Row>
        {products.map(product => (
          <TouchableOpacity key={product.id} style={styles.productCard} activeOpacity={0.9} onPress={() => openProduct(product)}>
            <Image source={{ uri: product.image }} style={styles.productImage} />
            <View style={styles.productBody}>
              <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
              <Text style={styles.productPrice}>{formatPrice(product.price, product.currency)}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </Row>
    </Block>
  );
}

function openProduct(product: ShopifyProduct) {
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
}

const styles = StyleSheet.create({
  announcement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
    borderRadius: moderateScale(12),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(10),
    marginBottom: verticalScale(20),
  },
  announcementText: { flex: 1, color: '#FFFFFF', fontSize: moderateScale(13), fontWeight: '700' },
  sliderContainer: { marginBottom: verticalScale(24) },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: scale(6), marginTop: verticalScale(10) },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#d4d4d4' },
  dotActive: { width: 16, backgroundColor: '#d60407' },
  offerCard: {
    flexDirection: 'row',
    width: moderateScale(260),
    height: moderateScale(124),
    borderRadius: moderateScale(16),
    overflow: 'hidden',
  },
  offerBody: { flex: 1, justifyContent: 'space-between', padding: scale(14) },
  offerTitle: { color: '#FFFFFF', fontSize: moderateScale(16), fontWeight: '800' },
  offerSubtitle: { color: 'rgba(255,255,255,0.85)', fontSize: moderateScale(12), marginTop: 2 },
  offerCode: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.8)',
    borderRadius: 6,
    paddingHorizontal: scale(8),
    paddingVertical: 3,
  },
  offerCodeText: { color: '#FFFFFF', fontSize: moderateScale(12), fontWeight: '800', letterSpacing: 1 },
  offerImage: { width: moderateScale(96), height: '100%' },
  productCard: { width: moderateScale(150), backgroundColor: '#FFFFFF', borderRadius: moderateScale(16), overflow: 'hidden' },
  productImage: { width: '100%', height: moderateScale(150) },
  productBody: { padding: scale(10), gap: 4 },
  productName: { color: '#1c0d15', fontSize: moderateScale(13), fontWeight: '600' },
  productPrice: { color: '#d60407', fontSize: moderateScale(13), fontWeight: '800' },
  bannerContainer: {
    borderRadius: moderateScale(16),
    overflow: 'hidden',
  },
  banner: {
    width: SLIDE_WIDTH,
    height: verticalScale(220),
  },
  bannerImage: {
    borderRadius: moderateScale(16),
  },
  bannerGradient: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: scale(20),
  },
  offerBadge: {
    backgroundColor: '#d60407',
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(20),
    alignSelf: 'flex-start',
    marginBottom: verticalScale(8),
  },
  offerBadgeText: {
    color: '#FFFFFF',
    fontSize: moderateScale(10),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: moderateScale(28),
    fontWeight: '800',
    fontStyle: 'italic',
    marginBottom: verticalScale(4),
  },
  bannerSubtitle: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: moderateScale(18),
    fontWeight: '500',
    marginBottom: verticalScale(12),
  },
  shopNowButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: scale(24),
    paddingVertical: verticalScale(10),
    borderRadius: moderateScale(20),
    alignSelf: 'flex-start',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  shopNowText: {
    color: '#d60407',
    fontSize: moderateScale(14),
    fontWeight: '700',
  },
  sectionContainer: {
    marginBottom: verticalScale(24),
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: verticalScale(16),
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  sectionDot: {
    width: moderateScale(8),
    height: moderateScale(8),
    borderRadius: moderateScale(4),
    backgroundColor: '#d60407',
  },
  sectionTitle: {
    fontSize: moderateScale(20),
    fontWeight: '800',
    color: '#1c0d15',
  },
  seeAllText: {
    fontSize: moderateScale(12),
    fontWeight: '700',
    color: '#d60407',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  rowContent: {
    paddingRight: scale(16),
    gap: scale(12),
  },
  quickActionCard: {
    width: moderateScale(120),
    height: moderateScale(120),
    borderRadius: moderateScale(16),
    padding: scale(16),
    justifyContent: 'space-between',
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  quickActionText: {
    color: '#FFFFFF',
    fontSize: moderateScale(12),
    fontWeight: '800',
    lineHeight: moderateScale(16),
  },
  quickActionSubtext: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: moderateScale(10),
    fontWeight: '600',
    marginTop: 2,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: scale(12),
  },
  categoryCard: {
    width: (width - scale(32) - scale(12)) / 2 - 1,
    aspectRatio: 4 / 5,
    borderRadius: moderateScale(16),
    overflow: 'hidden',
  },
  categoryImage: {
    flex: 1,
  },
  categoryImageStyle: {
    borderRadius: moderateScale(16),
  },
  categoryGradient: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: scale(16),
  },
  categoryName: {
    color: '#FFFFFF',
    fontSize: moderateScale(18),
    fontWeight: '700',
  },
  categoryItems: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: moderateScale(10),
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});

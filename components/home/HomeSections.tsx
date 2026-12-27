// The sections of a page, drawn in the order and style set in the App Studio.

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
import { cornerOf, fitName, gridOf } from '../../lib/columns';
import { collectionName, type AppConfig } from '../../lib/appConfig';
import { useAppConfig } from '../../lib/appConfigContext';
import { IMAGE_RATIOS, isLive, type AppLink, type CategoryCard, type HomeSection, type SectionStyle, type Slide } from '../../lib/homeLayout';
import { useLanguage } from '../../lib/language';
import { openVideo } from '../../lib/links';
import { getProductsByCollection, thumb, type ShopifyCollection, type ShopifyProduct } from '../../lib/shopify';
import { CollectionCard } from '../collection-card';
import { Price, SaleBadge } from '../price';
import { iconName } from './icon-name';
import { Reviews } from './Reviews';

const { width, height } = Dimensions.get('window');
const scale = (size: number) => (width / 375) * size;
const verticalScale = (size: number) => (height / 812) * size;
const moderateScale = (size: number, factor = 0.5) => size + (scale(size) - size) * factor;

const SLIDE_MS = 5000;

const TITLE_SCALE = { s: 0.8, m: 1, l: 1.3 };
const RADIUS = { square: 0, rounded: moderateScale(16), round: moderateScale(28) };

type Props = {
  sections: HomeSection[];
  config: AppConfig;
  collections: ShopifyCollection[];
  onOpen: (link: AppLink) => void;
  /** Space the page leaves on each side of its content. */
  gutter?: number;
};
/** How one section looks, worked out from its style. */
type Look = {
  gutter: number;
  width: number;
  background: string;
  textColor: string;
  titleScale: number;
  radius: number;
};
type SectionProps = Omit<Props, 'sections' | 'gutter'> & { look: Look };
type SectionOf<T extends HomeSection['type']> = Extract<HomeSection, { type: T }>;

const lookOf = (style: SectionStyle, gutter: number): Look => ({
  gutter,
  width: width - gutter * 2,
  background: style.background,
  textColor: style.textColor,
  titleScale: TITLE_SCALE[style.titleSize],
  radius: RADIUS[style.shape],
});

export function HomeSections({ sections, gutter = scale(16), ...props }: Props) {
  return sections
    .filter(section => section.enabled)
    .map(section => <Section key={section.id} section={section} look={lookOf(section.style, gutter)} {...props} />);
}

function Section({ section, ...props }: SectionProps & { section: HomeSection }) {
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
    case 'image':
      return <Picture section={section} {...props} />;
    case 'text':
      return <TextBlock section={section} {...props} />;
    case 'video':
      return <Video section={section} {...props} />;
    case 'countdown':
      return <Countdown section={section} {...props} />;
    case 'tiles':
      return <Tiles section={section} {...props} />;
    case 'reviews':
      return <GoogleReviews section={section} {...props} />;
    case 'spacer':
      return (
        <View style={[styles.spacer, { height: section.height }]}>{section.line && <View style={styles.line} />}</View>
      );
  }
}

/** The space around a section. A background colour runs to the edges of the screen. */
function Frame({ look, children }: { look: Look; children: React.ReactNode }) {
  return (
    <View
      style={[
        styles.sectionContainer,
        !!look.background && {
          backgroundColor: look.background,
          marginHorizontal: -look.gutter,
          paddingHorizontal: look.gutter,
          paddingVertical: verticalScale(20),
        },
      ]}
    >
      {children}
    </View>
  );
}

const titleStyle = (look: Look, size: number) => ({
  fontSize: moderateScale(size) * look.titleScale,
  ...(look.textColor ? { color: look.textColor } : null),
});

function Block({ title, look, onSeeAll, children }: { title: string; look: Look; onSeeAll?: () => void; children: React.ReactNode }) {
  const { t } = useLanguage();
  if (!title) return <Frame look={look}>{children}</Frame>;
  return (
    <Frame look={look}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleContainer}>
          <View style={styles.sectionDot} />
          <Text style={[styles.sectionTitle, titleStyle(look, 20)]}>{t(title)}</Text>
        </View>
        {onSeeAll && (
          <TouchableOpacity onPress={onSeeAll}>
            <Text style={styles.seeAllText}>{t('See All')}</Text>
          </TouchableOpacity>
        )}
      </View>
      {children}
    </Frame>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowContent}>
      {children}
    </ScrollView>
  );
}

const PAGE_GAP = scale(12);
const PRODUCTS_PER_PAGE = 3;

/** A row that shows `perPage` whole cards and moves by that many with each swipe. */
function Pages({ look, perPage, children }: { look: Look; perPage: number; children: (cardWidth: number) => React.ReactNode[] }) {
  const [index, setIndex] = useState(0);
  const cards = children((look.width - PAGE_GAP * (perPage - 1)) / perPage);
  const count = Math.ceil(cards.length / perPage);
  // One gap wider than the cards, so a page ends exactly where the next card starts.
  const page = look.width + PAGE_GAP;
  return (
    <>
      <ScrollView
        horizontal
        pagingEnabled
        scrollEnabled={count > 1}
        showsHorizontalScrollIndicator={false}
        style={{ width: page }}
        contentContainerStyle={styles.pages}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent: { contentOffset, contentSize } }) => {
          // A partly full last page ends early, where its cards still fill the row.
          const atEnd = contentOffset.x + page >= contentSize.width - 1;
          setIndex(atEnd ? count - 1 : Math.round(contentOffset.x / page));
        }}
      >
        {cards}
      </ScrollView>
      {count > 1 && <Dots count={count} index={index} />}
    </>
  );
}

function Dots({ count, index }: { count: number; index: number }) {
  return (
    <View style={styles.dots}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
      ))}
    </View>
  );
}

function Announcement({ section, look, onOpen }: SectionProps & { section: SectionOf<'announcement'> }) {
  const { t } = useLanguage();
  if (!section.text) return null;
  const color = look.textColor || '#FFFFFF';
  return (
    <TouchableOpacity
      style={[styles.announcement, { backgroundColor: section.color, borderRadius: look.radius * 0.75 }]}
      activeOpacity={0.9}
      disabled={section.link.type === 'none'}
      onPress={() => onOpen(section.link)}
    >
      <MaterialIcons name="local-offer" size={moderateScale(16)} color={color} />
      <Text style={[styles.announcementText, { color }]}>{t(section.text)}</Text>
    </TouchableOpacity>
  );
}

function Slider({ section, look, onOpen }: SectionProps & { section: SectionOf<'slider'> }) {
  const slides = section.slides.filter(slide => isLive(slide));
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);

  // Starts again after every change of slide, so a swipe gets its full time too.
  useEffect(() => {
    if (!section.autoplay || count < 2) return;
    const timer = setTimeout(() => {
      const next = (index + 1) % count;
      scroller.current?.scrollTo({ x: next * look.width, animated: true });
      setIndex(next);
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [section.autoplay, count, index, look.width]);

  if (!count) return null;
  return (
    <Frame look={look}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        scrollEnabled={count > 1}
        showsHorizontalScrollIndicator={false}
        style={[styles.bannerContainer, { borderRadius: look.radius }]}
        onMomentumScrollEnd={e => setIndex(Math.round(e.nativeEvent.contentOffset.x / look.width))}
      >
        {slides.map(slide => (
          <Banner key={slide.id} slide={slide} look={look} onOpen={onOpen} />
        ))}
      </ScrollView>
      {count > 1 && <Dots count={count} index={index} />}
    </Frame>
  );
}

function Banner({ slide, look, onOpen }: { slide: Slide; look: Look; onOpen: Props['onOpen'] }) {
  const { t } = useLanguage();
  return (
    <TouchableOpacity activeOpacity={0.95} disabled={slide.link.type === 'none'} onPress={() => onOpen(slide.link)}>
      <ImageBackground source={{ uri: thumb(slide.image, 1000) }} style={[styles.banner, { width: look.width }]} imageStyle={{ borderRadius: look.radius }}>
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={styles.bannerGradient}>
          {!!slide.badge && (
            <View style={styles.offerBadge}>
              <Text style={styles.offerBadgeText}>{t(slide.badge)}</Text>
            </View>
          )}
          {!!slide.title && <Text style={[styles.bannerTitle, { fontSize: moderateScale(28) * look.titleScale }]}>{t(slide.title)}</Text>}
          {!!slide.subtitle && <Text style={styles.bannerSubtitle}>{t(slide.subtitle)}</Text>}
          {!!slide.button && (
            <View style={styles.shopNowButton}>
              <Text style={styles.shopNowText}>{t(slide.button)}</Text>
            </View>
          )}
        </LinearGradient>
      </ImageBackground>
    </TouchableOpacity>
  );
}

function QuickActions({ config, look, onOpen }: SectionProps) {
  const { t } = useLanguage();
  // A button that opens nothing looks broken, so it waits until it has a link.
  const actions = config.quickActions.filter(action => action.enabled && action.link.type !== 'none');
  if (!actions.length) return null;
  return (
    <Block title="Quick Actions" look={look}>
      <Row>
        {actions.map(action => (
          <TouchableOpacity key={action.id} activeOpacity={0.8} onPress={() => onOpen(action.link)}>
            <LinearGradient
              colors={action.colors}
              style={[styles.quickActionCard, { borderRadius: look.radius, shadowColor: action.colors[0] }]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <MaterialIcons name={iconName(action.icon)} size={moderateScale(28)} color="#FFFFFF" />
              <View>
                <Text style={styles.quickActionText}>{t(action.label)}</Text>
                {!!action.subtitle && <Text style={styles.quickActionSubtext}>{t(action.subtitle)}</Text>}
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

/** A hand-picked card without its own picture shows its collection's. */
function cardImage({ image, link }: CategoryCard, collections: ShopifyCollection[]) {
  if (image) return thumb(image);
  return (link.type === 'collection' && collections.find(c => c.handle === link.value)?.image) || '';
}

function Categories({ section, look, config, collections, onOpen }: SectionProps & { section: SectionOf<'categories'> }) {
  const { t } = useLanguage();
  const cards =
    section.source === 'custom'
      ? section.items.map(card => ({ ...card, image: cardImage(card, collections) }))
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
  const grid = gridOf(look.width, section.columns, scale(12));

  return (
    <Block title={section.title} look={look} onSeeAll={() => router.push('/collections?type=all' as any)}>
      <View style={[styles.grid, { gap: grid.gap }]}>
        {cards.map(card => (
          <CollectionCard
            key={card.id}
            grid={grid}
            name={t(card.name)}
            subtitle={t(card.subtitle)}
            image={card.image}
            radius={look.radius}
            big={{ fontSize: moderateScale(18), padding: scale(16) }}
            textColor={look.textColor}
            scale={moderateScale}
            onPress={() => onOpen(card.link)}
          />
        ))}
      </View>
    </Block>
  );
}

function Offers({ section, look, onOpen }: SectionProps & { section: SectionOf<'offers'> }) {
  const { t } = useLanguage();
  const offers = section.items.filter(offer => isLive(offer));
  if (!offers.length) return null;
  return (
    <Block title={section.title} look={look}>
      <Pages look={look} perPage={1}>
        {cardWidth => offers.map(offer => (
          <TouchableOpacity
            key={offer.id}
            style={[styles.offerCard, { width: cardWidth, backgroundColor: offer.color, borderRadius: look.radius }]}
            activeOpacity={0.9}
            disabled={offer.link.type === 'none'}
            onPress={() => onOpen(offer.link)}
          >
            <View style={styles.offerBody}>
              <View>
                <Text style={styles.offerTitle} numberOfLines={2}>{t(offer.title)}</Text>
                {!!offer.subtitle && <Text style={styles.offerSubtitle} numberOfLines={1}>{t(offer.subtitle)}</Text>}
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
      </Pages>
    </Block>
  );
}

function ProductRow({ section, look, onOpen }: SectionProps & { section: SectionOf<'products'> }) {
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
    <Block title={section.title} look={look} onSeeAll={() => onOpen({ type: 'collection', value: collection })}>
      <Pages look={look} perPage={PRODUCTS_PER_PAGE}>
        {cardWidth => products.map(product => (
          <TouchableOpacity
            key={product.id}
            style={[styles.productCard, { width: cardWidth, borderRadius: cornerOf(look.radius, cardWidth) }]}
            activeOpacity={0.9}
            onPress={() => openProduct(product)}
          >
            <Image source={{ uri: product.image }} style={styles.productImage} />
            <SaleBadge
              variantId={product.variantId}
              price={product.price}
              top={scale(6)}
              left={scale(6)}
              fontSize={moderateScale(10)}
              short
            />
            <View style={styles.productBody}>
              <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
              <Price variantId={product.variantId} price={product.price} currency={product.currency} style={styles.productPrice} />
            </View>
          </TouchableOpacity>
        ))}
      </Pages>
    </Block>
  );
}

function Picture({ section, look, onOpen }: SectionProps & { section: SectionOf<'image'> }) {
  if (!section.image) return null;
  return (
    <Frame look={look}>
      <TouchableOpacity activeOpacity={0.95} disabled={section.link.type === 'none'} onPress={() => onOpen(section.link)}>
        <Image
          source={{ uri: thumb(section.image, 1000) }}
          style={{ width: '100%', aspectRatio: IMAGE_RATIOS[section.size], borderRadius: look.radius }}
        />
      </TouchableOpacity>
    </Frame>
  );
}

function TextBlock({ section, look, onOpen }: SectionProps & { section: SectionOf<'text'> }) {
  const { title, body, button, link } = section;
  const centered = section.align === 'center';
  const textAlign = centered ? 'center' : 'left';
  if (!title && !body && !button) return null;
  return (
    <Frame look={look}>
      <View style={[styles.textBlock, centered && { alignItems: 'center' }]}>
        {!!title && <Text style={[styles.sectionTitle, titleStyle(look, 22), { textAlign }]}>{title}</Text>}
        {!!body && <Text style={[styles.textBody, !!look.textColor && { color: look.textColor }, { textAlign }]}>{body}</Text>}
        {!!button && (
          <TouchableOpacity style={styles.textButton} activeOpacity={0.9} onPress={() => onOpen(link)}>
            <Text style={styles.textButtonLabel}>{button}</Text>
          </TouchableOpacity>
        )}
      </View>
    </Frame>
  );
}

function Video({ section, look }: SectionProps & { section: SectionOf<'video'> }) {
  if (!section.url) return null;
  return (
    <Block title={section.title} look={look}>
      <TouchableOpacity
        activeOpacity={0.9}
        accessibilityLabel={`Play video ${section.title}`.trim()}
        onPress={() => openVideo(section.url)}
      >
        <ImageBackground
          source={section.image ? { uri: thumb(section.image, 1000) } : undefined}
          style={[styles.video, { borderRadius: look.radius }]}
        >
          <View style={styles.playButton}>
            <MaterialIcons name="play-arrow" size={moderateScale(36)} color="#FFFFFF" />
          </View>
        </ImageBackground>
      </TouchableOpacity>
    </Block>
  );
}

function Countdown({ section, look, onOpen }: SectionProps & { section: SectionOf<'countdown'> }) {
  const { t } = useLanguage();
  const [now, setNow] = useState(Date.now);
  const left = section.endsAt - now;
  const running = left > 0;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  if (!running) return null;
  const seconds = Math.floor(left / 1000);
  const units = [
    ['days', Math.floor(seconds / 86400)],
    ['hours', Math.floor(seconds / 3600) % 24],
    ['min', Math.floor(seconds / 60) % 60],
    ['sec', seconds % 60],
  ] as const;
  const color = look.textColor || '#FFFFFF';
  return (
    <TouchableOpacity
      style={[styles.countdown, { backgroundColor: section.color, borderRadius: look.radius }]}
      activeOpacity={0.9}
      disabled={section.link.type === 'none'}
      onPress={() => onOpen(section.link)}
    >
      {!!section.title && (
        <Text style={[styles.countdownTitle, { color, fontSize: moderateScale(18) * look.titleScale }]}>{section.title}</Text>
      )}
      <View style={styles.countdownUnits}>
        {units.map(([unit, n]) => (
          <View key={unit} style={styles.countdownUnit}>
            <Text style={[styles.countdownNumber, { color }]}>{String(n).padStart(2, '0')}</Text>
            <Text style={[styles.countdownLabel, { color }]}>{t(unit)}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );
}

function Tiles({ section, look, collections, onOpen }: SectionProps & { section: SectionOf<'tiles'> }) {
  const { t } = useLanguage();
  if (!section.items.length) return null;
  const grid = section.layout === 'grid' ? gridOf(look.width, section.columns, scale(12)) : null;
  const size = grid ? grid.width : moderateScale(84);
  const borderRadius = look.radius === RADIUS.round ? size / 2 : cornerOf(look.radius, size);
  const reach = grid?.nameReach ?? 0;
  const fit = (name: string) =>
    grid?.nameBelow ? fitName(name, size + reach * 2, grid.columns, 2, moderateScale) : { fontSize: moderateScale(12), numberOfLines: 2 };
  const tiles = section.items.map(tile => {
    const { fontSize, numberOfLines } = fit(t(tile.name));
    return (
      <TouchableOpacity
        key={tile.id}
        style={{ width: size }}
        activeOpacity={0.9}
        disabled={tile.link.type === 'none'}
        onPress={() => onOpen(tile.link)}
      >
        <Image
          source={{ uri: cardImage(tile, collections) || undefined }}
          style={[styles.tileImage, { width: size, height: size, borderRadius }]}
        />
        <View style={{ marginHorizontal: -reach }}>
          <Text style={[styles.tileName, { fontSize }, !!look.textColor && { color: look.textColor }]} numberOfLines={numberOfLines}>
            {t(tile.name)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  });
  return (
    <Block title={section.title} look={look}>
      {grid ? <View style={[styles.grid, { gap: grid.gap }]}>{tiles}</View> : <Row>{tiles}</Row>}
    </Block>
  );
}

function GoogleReviews({ section, look }: SectionProps & { section: SectionOf<'reviews'> }) {
  if (!section.items.length) return null;
  return (
    <Block title={section.title} look={look}>
      <Reviews items={section.items} url={section.url} textColor={look.textColor} radius={look.radius} scale={moderateScale} />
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
  spacer: { justifyContent: 'center' },
  line: { height: 1, backgroundColor: 'rgba(0,0,0,0.1)' },
  textBlock: { alignItems: 'flex-start', gap: verticalScale(8) },
  textBody: { color: '#6b6b6b', fontSize: moderateScale(14), lineHeight: moderateScale(21) },
  textButton: {
    backgroundColor: '#d60407',
    borderRadius: moderateScale(20),
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(10),
    marginTop: verticalScale(4),
  },
  textButtonLabel: { color: '#FFFFFF', fontSize: moderateScale(14), fontWeight: '700' },
  video: {
    aspectRatio: 16 / 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1c0d15',
    overflow: 'hidden',
  },
  playButton: {
    width: moderateScale(60),
    height: moderateScale(60),
    borderRadius: moderateScale(30),
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdown: { alignItems: 'center', padding: scale(16), marginBottom: verticalScale(24), gap: verticalScale(12) },
  countdownTitle: { fontWeight: '800', textAlign: 'center' },
  countdownUnits: { flexDirection: 'row', gap: scale(10) },
  countdownUnit: {
    minWidth: moderateScale(54),
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: moderateScale(10),
    paddingVertical: verticalScale(6),
  },
  countdownNumber: { fontSize: moderateScale(20), fontWeight: '800', fontVariant: ['tabular-nums'] },
  countdownLabel: { fontSize: moderateScale(10), opacity: 0.85 },
  tileImage: { backgroundColor: '#f1e4e8' },
  tileName: { color: '#1c0d15', fontWeight: '600', textAlign: 'center', marginTop: verticalScale(6) },
  announcement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(10),
    marginBottom: verticalScale(20),
  },
  announcementText: { flex: 1, fontSize: moderateScale(13), fontWeight: '700' },
  // The space at the end lets the last page line up like the others.
  pages: { gap: PAGE_GAP, paddingRight: PAGE_GAP },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: scale(6), marginTop: verticalScale(10) },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#d4d4d4' },
  dotActive: { width: 16, backgroundColor: '#d60407' },
  offerCard: {
    flexDirection: 'row',
    height: moderateScale(124),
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
  productCard: { backgroundColor: '#FFFFFF', overflow: 'hidden' },
  productImage: { width: '100%', aspectRatio: 1 },
  productBody: { padding: scale(8), gap: 4 },
  productName: { color: '#1c0d15', fontSize: moderateScale(12), fontWeight: '600' },
  productPrice: { color: '#d60407', fontSize: moderateScale(13), fontWeight: '800' },
  bannerContainer: {
    overflow: 'hidden',
  },
  banner: {
    height: verticalScale(220),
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});

// Google reviews of one shop. Google's rules: name the author, say "Google Maps", and say
// how the reviews were chosen and that Google doesn't check them.

import React, { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useLanguage } from '../../lib/language';
import { openUrl } from '../../lib/links';
import { getReviews, type Review, type ShopReviews } from '../../lib/reviews';

/** The reviews of a shop, or null while they load and when there is nothing to show. */
export function useShopReviews(placeId: string): ShopReviews | null {
  const { language } = useLanguage();
  const [shop, setShop] = useState<ShopReviews | null>(null);
  useEffect(() => {
    if (!placeId) return;
    let mounted = true;
    getReviews(placeId, language)
      .then(next => mounted && setShop(next))
      .catch(err => {
        console.warn('[reviews] could not be read:', String(err));
        if (mounted) setShop(null);
      });
    return () => {
      mounted = false;
    };
  }, [placeId, language]);
  return shop?.reviews.length ? shop : null;
}

type Props = { shop: ShopReviews; textColor: string; radius: number; scale: (size: number) => number };

export function Reviews({ shop, textColor, radius, scale }: Props) {
  const { t } = useLanguage();
  const color = textColor || '#5E5E5E';
  return (
    <View style={{ gap: scale(12) }}>
      <View>
        <Text style={{ color: textColor || '#1c0d15', fontSize: scale(14), fontWeight: '600' }}>{shop.name}</Text>
        <View style={styles.summary}>
          <Text style={{ color: textColor || '#1c0d15', fontSize: scale(14), fontWeight: '800' }}>{shop.rating.toFixed(1)}</Text>
          <Stars rating={shop.rating} size={scale(15)} />
          <Text style={{ color, fontSize: scale(12) }}>{t('{n} reviews', { n: shop.count })}</Text>
          <Text style={{ color, fontSize: scale(12) }}>·</Text>
          <Text style={[styles.google, { color }]} numberOfLines={1}>Google Maps</Text>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: scale(12), paddingRight: scale(16) }}>
        {shop.reviews.map(review => (
          <Card key={review.id} review={review} radius={radius} scale={scale} />
        ))}
      </ScrollView>
      <View style={{ gap: scale(6) }}>
        <Text style={{ color, fontSize: scale(11), lineHeight: scale(16) }}>
          {t('Only 4 and 5 star reviews are shown, most relevant first. Google does not verify reviews.')}
        </Text>
        {!!shop.url && (
          <TouchableOpacity onPress={() => openUrl(shop.url)} accessibilityRole="link">
            <Text style={{ color: textColor || '#d60407', fontSize: scale(12), fontWeight: '700' }}>{t('See all reviews on Google Maps')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function Card({ review, radius, scale }: { review: Review; radius: number; scale: Props['scale'] }) {
  const { t } = useLanguage();
  const avatar = { width: scale(30), height: scale(30), borderRadius: scale(15) };
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      disabled={!review.url}
      onPress={() => openUrl(review.url)}
      style={[styles.card, { width: scale(260), padding: scale(14), gap: scale(10), borderRadius: radius }]}
    >
      <View style={styles.cardTop}>
        <Stars rating={review.rating} size={scale(16)} />
        <Text style={[styles.small, { fontSize: scale(11) }]}>{review.when}</Text>
      </View>
      <View style={{ flex: 1, gap: scale(4) }}>
        {!!review.text && (
          <Text style={{ color: '#1c0d15', fontSize: scale(13), lineHeight: scale(19) }} numberOfLines={5}>{review.text}</Text>
        )}
        {review.translated && <Text style={[styles.small, { fontSize: scale(11) }]}>{t('Translated by Google')}</Text>}
      </View>
      <TouchableOpacity style={styles.author} disabled={!review.authorUrl} onPress={() => openUrl(review.authorUrl)}>
        {review.photo ? (
          <Image source={{ uri: review.photo }} style={avatar} />
        ) : (
          <View style={[styles.noPhoto, avatar]}>
            <MaterialIcons name="person" size={scale(18)} color="#d60407" />
          </View>
        )}
        <Text style={[styles.name, { fontSize: scale(13) }]} numberOfLines={1}>{review.author}</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

function Stars({ rating, size }: { rating: number; size: number }) {
  return (
    <View style={styles.stars} accessible accessibilityLabel={`${rating} / 5`}>
      {[1, 2, 3, 4, 5].map(n => (
        <MaterialIcons key={n} name={rating >= n - 0.25 ? 'star' : rating >= n - 0.75 ? 'star-half' : 'star-border'} size={size} color="#f5a623" />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  // Google sets the size (12 to 16) and weight of its name.
  google: { fontSize: 13, fontWeight: '400' },
  card: { backgroundColor: '#FFFFFF' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  small: { color: '#5E5E5E' },
  stars: { flexDirection: 'row' },
  author: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, color: '#1c0d15', fontWeight: '700' },
  noPhoto: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1e4e8' },
});

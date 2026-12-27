// Reviews the shop copied from Google Maps in the App Studio.

import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { Review } from '../../lib/homeLayout';
import { useLanguage } from '../../lib/language';
import { openUrl } from '../../lib/links';

type Scale = (size: number) => number;
type Props = { items: Review[]; url: string; textColor: string; radius: number; scale: Scale };

export function Reviews({ items, url, textColor, radius, scale }: Props) {
  const { t } = useLanguage();
  return (
    <View style={{ gap: scale(12) }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: scale(12), paddingRight: scale(16) }}>
        {items.map(review => (
          <Card key={review.id} review={review} radius={radius} scale={scale} />
        ))}
      </ScrollView>
      <View style={{ gap: scale(6) }}>
        <Text style={{ color: textColor || '#5E5E5E', fontSize: scale(11) }}>
          {t('Selected 4 and 5 star reviews from Google Maps.')}
        </Text>
        {!!url && (
          <TouchableOpacity onPress={() => openUrl(url)} accessibilityRole="link">
            <Text style={{ color: textColor || '#d60407', fontSize: scale(13), fontWeight: '700' }}>{t('See all reviews on Google Maps')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

/** Long reviews are cut off after five lines; tapping the card shows the rest. */
function Card({ review, radius, scale }: { review: Review; radius: number; scale: Scale }) {
  const [open, setOpen] = useState(false);
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => setOpen(!open)}
      style={[styles.card, { width: scale(260), padding: scale(14), gap: scale(10), borderRadius: radius }]}
    >
      <View style={styles.stars} accessible accessibilityLabel={`${review.rating} / 5`}>
        {[1, 2, 3, 4, 5].map(n => (
          <MaterialIcons key={n} name={n <= review.rating ? 'star' : 'star-border'} size={scale(16)} color="#f5a623" />
        ))}
      </View>
      <Text style={{ flex: 1, color: '#1c0d15', fontSize: scale(13), lineHeight: scale(19) }} numberOfLines={open ? undefined : 5}>
        {review.text}
      </Text>
      <View style={styles.author}>
        <View style={[styles.avatar, { width: scale(30), height: scale(30), borderRadius: scale(15) }]}>
          <MaterialIcons name="person" size={scale(18)} color="#d60407" />
        </View>
        <Text style={[styles.name, { fontSize: scale(13) }]} numberOfLines={1}>{review.author}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF' },
  stars: { flexDirection: 'row' },
  author: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1e4e8' },
  name: { flex: 1, color: '#1c0d15', fontWeight: '700' },
});

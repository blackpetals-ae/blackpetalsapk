// A product in a grid with 3 or more in a row: its picture, with the name and price under it.

import React from 'react';
import { ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { drawButton } from '../lib/buttons';
import { PRODUCT_BUTTONS_UNTIL, PRODUCT_PRICE_SIZE, cornerOf, fitName, type Grid } from '../lib/columns';
import { useLanguage } from '../lib/language';
import type { ShopifyProduct } from '../lib/shopify';
import { Price, SaleBadge } from './price';

type Props = {
  product: ShopifyProduct;
  grid: Grid;
  scale: (size: number) => number;
  /** The quick add button's look. */
  addLook: ReturnType<typeof drawButton>;
  wished: boolean;
  onWish: () => void;
  onAdd: () => void;
  onOpen: () => void;
};

export function SmallProductCard({ product, grid, scale, addLook, wished, onWish, onAdd, onOpen }: Props) {
  const { t } = useLanguage();
  const { width, columns, nameReach } = grid;
  const { fontSize, numberOfLines } = fitName(product.name, width + nameReach * 2, columns, 2, scale);
  // On smaller pictures the buttons would leave no room to tap the product itself.
  const hasButtons = columns <= PRODUCT_BUTTONS_UNTIL;
  const round = width / 4;
  const inset = width / 16;
  const add = addLook.px(round);

  return (
    <TouchableOpacity style={{ width }} activeOpacity={0.9} accessibilityLabel={product.name} onPress={onOpen}>
      <ImageBackground
        source={{ uri: product.image }}
        style={styles.picture}
        imageStyle={{ borderRadius: cornerOf(scale(16), width) }}
      >
        <SaleBadge variantId={product.variantId} price={product.price} top={inset} left={inset} fontSize={Math.max(8, width * 0.1)} short />
        {hasButtons && (
          <>
            <TouchableOpacity
              style={[styles.button, styles.wish, { top: inset, right: inset, width: round, height: round, borderRadius: round / 2 }]}
              hitSlop={inset}
              accessibilityLabel={t('Wishlist')}
              onPress={onWish}
            >
              <MaterialIcons name={wished ? 'favorite' : 'favorite-border'} size={round * 0.65} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.button,
                { bottom: inset, right: inset, width: add, height: add, borderRadius: addLook.radius(round / 2), backgroundColor: addLook.fill },
              ]}
              hitSlop={inset}
              accessibilityLabel={t('Add to Cart')}
              onPress={onAdd}
            >
              <MaterialIcons name="add" size={add * 0.65} color={addLook.ink} />
            </TouchableOpacity>
          </>
        )}
      </ImageBackground>
      <View style={[styles.info, { marginHorizontal: -nameReach }]}>
        <Text style={[styles.name, { fontSize }]} numberOfLines={numberOfLines}>{product.name}</Text>
        <Price
          variantId={product.variantId}
          price={product.price}
          currency={product.currency}
          style={[styles.price, { fontSize: scale(PRODUCT_PRICE_SIZE[columns]) }]}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  picture: { aspectRatio: 3 / 4 },
  button: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  wish: { backgroundColor: 'rgba(0, 0, 0, 0.25)' },
  info: { marginTop: 5 },
  name: { color: '#1b0d15', fontWeight: '600', textAlign: 'center' },
  price: { color: '#6b6b6b', textAlign: 'center', marginTop: 1 },
});

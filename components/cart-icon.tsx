// The cart icon, with how many products are in the cart on its corner.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useCart } from '../lib/cart';

type Props = {
  size: number;
  color: string;
};

export function CartIcon({ size, color }: Props) {
  const { itemCount } = useCart();
  const badge = Math.max(16, size * 0.72);

  return (
    <View>
      <MaterialIcons name="shopping-cart" size={size} color={color} />
      {itemCount > 0 && (
        <View
          style={[
            styles.badge,
            { top: -badge * 0.5, right: -badge * 0.5, minWidth: badge, height: badge, borderRadius: badge / 2 },
          ]}
        >
          {/* Follows the icon's size, not the phone's text size, so it stays inside its circle. */}
          <Text style={[styles.count, { fontSize: badge * 0.6, lineHeight: badge * 0.8 }]} allowFontScaling={false}>
            {itemCount > 99 ? '99+' : itemCount}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    backgroundColor: '#d60407',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    pointerEvents: 'none',
  },
  count: { color: '#FFFFFF', fontWeight: '700', textAlign: 'center', includeFontPadding: false },
});

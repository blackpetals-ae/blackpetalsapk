// A price, with the old one crossed out next to it while the shop has a sale on everything.

import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { salePrice, usePercentOff } from '../lib/sale';
import { formatPrice } from '../lib/shopify';

type Props = {
  amount: number;
  currency: string;
  /** Put before the price, such as "+". */
  prefix?: string;
  style?: StyleProp<TextStyle>;
};

export function Price({ amount, currency, prefix = '', style }: Props) {
  const now = salePrice(amount, usePercentOff());
  const { fontSize = 14 } = StyleSheet.flatten(style) ?? {};
  return (
    <Text style={style}>
      {prefix}{formatPrice(now, currency)}
      {now < amount && (
        <>
          {' '}
          {/* The space that can't break keeps the old price in one piece on narrow cards. */}
          <Text style={[styles.old, { fontSize: Math.max(10, fontSize * 0.6) }]}>{formatPrice(amount, currency).replace(' ', '\u00a0')}</Text>
        </>
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  old: { fontWeight: '500', opacity: 0.7, textDecorationLine: 'line-through' },
});

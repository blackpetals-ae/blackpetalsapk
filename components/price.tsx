import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { useSalePrice } from '../lib/sales';
import { formatPrice } from '../lib/shopify';

// Keeps "AED" and its amount on one line.
const amount = (price: number, currency: string) => formatPrice(price, currency).replace(' ', '\u00a0');

type LookProps = {
  currency: string;
  style: StyleProp<TextStyle>;
  /** Colour of the old price. */
  oldColor?: string;
  prefix?: string;
  /** Puts the old price on its own line. */
  stacked?: boolean;
};

/** A price, with the old one crossed out next to it when `now` is lower. */
export function PriceText({ price, now, currency, style, oldColor = '#6b7280', prefix = '', stacked }: LookProps & { price: number; now: number }) {
  const size = StyleSheet.flatten(style)?.fontSize ?? 14;
  const small = { fontSize: stacked ? size * 0.5 : size * 0.85 };
  const percent = Math.round((1 - now / price) * 100);
  return (
    <Text style={style}>
      {prefix}{amount(now, currency)}
      {now < price && (
        <>
          {stacked ? '\n' : ' '}
          <Text style={[small, { color: oldColor, fontWeight: '400', textDecorationLine: 'line-through' }]}>{amount(price, currency)}</Text>
          {percent > 0 && <Text style={[small, { fontWeight: '700' }]}> -{percent}%</Text>}
        </>
      )}
    </Text>
  );
}

/** The price of one product, after the shop's automatic discounts. */
export function Price({ variantId, price, ...look }: LookProps & { variantId: string; price: number }) {
  const salePrice = useSalePrice([variantId]);
  return <PriceText price={price} now={salePrice(variantId, price)} {...look} />;
}

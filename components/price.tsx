import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { useLanguage } from '../lib/language';
import { shownPrice, useSalePrice } from '../lib/sales';
import { formatPrice } from '../lib/shopify';

// Keeps "AED" and its amount on one line.
const amount = (price: number, currency: string) => formatPrice(price, currency).replace(' ', '\u00a0');
/** "AED 1699" rather than "AED 1699.00". */
const wholeAmount = (price: number, currency: string) => amount(price, currency).replace(/\.00$/, '');

type LookProps = {
  currency: string;
  style: StyleProp<TextStyle>;
  /** Colour of the old price. */
  oldColor?: string;
  /** Puts the old price on its own line. */
  stacked?: boolean;
};

/** A price, with the old one crossed out next to it when `now` is lower. */
export function PriceText({ price, now, currency, style, oldColor = '#6b7280', stacked }: LookProps & { price: number; now: number }) {
  if (!(now < price)) return <Text style={style}>{amount(price, currency)}</Text>;
  const size = StyleSheet.flatten(style)?.fontSize ?? 14;
  const old = { fontSize: stacked ? size * 0.5 : size * 0.85, color: oldColor };
  return (
    <Text style={style}>
      {wholeAmount(shownPrice(price, now), currency)}
      {stacked ? '\n' : ' '}
      <Text style={[styles.old, old]}>{wholeAmount(price, currency)}</Text>
    </Text>
  );
}

/** The price of one product, after the shop's automatic discounts. */
export function Price({ variantId, price, ...look }: LookProps & { variantId: string; price: number }) {
  const salePrice = useSalePrice([variantId]);
  return <PriceText price={price} now={salePrice(variantId, price)} {...look} />;
}

type BadgeProps = {
  variantId: string;
  price: number;
  /** Distance from the top and left edges of the picture. */
  top: number;
  left: number;
  fontSize: number;
  /** "-15%" instead of "15% OFF", for small pictures. */
  short?: boolean;
};

/** How much is off, for the top left corner of a product's picture. Nothing without a discount. */
export function SaleBadge({ variantId, price, top, left, fontSize, short }: BadgeProps) {
  const { t } = useLanguage();
  const salePrice = useSalePrice([variantId]);
  const percent = Math.round((1 - salePrice(variantId, price) / price) * 100);
  if (!(percent > 0)) return null;
  return (
    <View
      style={[
        styles.badge,
        { top, left, paddingHorizontal: fontSize * 0.6, paddingVertical: fontSize * 0.25, borderRadius: fontSize * 0.5 },
      ]}
    >
      <Text style={[styles.badgeText, { fontSize }]}>{short ? `-${percent}%` : t('{n}% OFF', { n: percent })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  old: { fontWeight: '400', textDecorationLine: 'line-through' },
  badge: { position: 'absolute', backgroundColor: '#d60407', pointerEvents: 'none' },
  badgeText: { color: '#FFFFFF', fontWeight: '800' },
});

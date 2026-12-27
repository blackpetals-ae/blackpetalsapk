// Sort and filter choices for the product list. They apply as they are tapped.

import React from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLanguage } from '../lib/language';
import { NO_FILTERS, PRICES, SORTS, countFilters, type Filters } from '../lib/search';

/** Dots for the store's colour names. One that isn't here shows by name only. */
const DOTS: Record<string, string> = {
  Red: '#d60407', Pink: '#f48fb1', White: '#ffffff', Yellow: '#fdd835', Orange: '#fb8c00', Purple: '#8e44ad',
  Blue: '#1e88e5', Green: '#43a047', Black: '#1b1b1b', Brown: '#795548', Peach: '#ffcba4', Lavender: '#c3aee6',
  Burgundy: '#800020', Gold: '#d4af37', Silver: '#c0c0c0', Gray: '#8a8a8a', Maroon: '#6d0f1a',
};

const toggled = (list: string[], value: string) =>
  list.includes(value) ? list.filter(v => v !== value) : [...list, value];

type Props = {
  visible: boolean;
  filters: Filters;
  /** What the products on screen can be filtered by. Colours are null while they load. */
  flowers: string[];
  colors: string[] | null;
  /** How many products the choices leave. Null while they load. */
  count: number | null;
  onChange: (filters: Filters) => void;
  onClose: () => void;
};

export function FilterSheet({ visible, filters, flowers, colors, count, onChange, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const choice = (label: string, active: boolean, onPress: () => void, dot?: string) => (
    <TouchableOpacity
      key={label}
      style={[styles.choice, active && styles.choiceActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onPress}
    >
      {dot && <View style={[styles.dot, { backgroundColor: dot }]} />}
      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{t(label)}</Text>
    </TouchableOpacity>
  );
  // One line each, scrolling sideways, so the popup stays small.
  const line = (label: string, choices: React.ReactNode) => (
    <>
      <Text style={[styles.label, styles.inset]}>{t(label)}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.choices, styles.inset]}>
        {choices}
      </ScrollView>
    </>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.cover}>
        <Pressable style={styles.outside} accessibilityLabel={t('Close')} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('Sort and filter')}</Text>
            <TouchableOpacity style={styles.close} hitSlop={6} accessibilityLabel={t('Close')} onPress={onClose}>
              <MaterialIcons name="close" size={20} color="#1b0d15" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            {line('Sort by', SORTS.map(s => choice(s.label, filters.sort === s.id, () => onChange({ ...filters, sort: s.id }))))}
            {line('Price', PRICES.map(p => choice(p.label, filters.price === p.id, () => onChange({ ...filters, price: p.id }))))}
            {flowers.length > 0 &&
              line(
                'Flower type',
                flowers.map(f =>
                  choice(f, filters.flowers.includes(f), () => onChange({ ...filters, flowers: toggled(filters.flowers, f) })),
                ),
              )}
            {!colors && line('Color', <ActivityIndicator size="small" color="#d60407" />)}
            {!!colors?.length &&
              line(
                'Color',
                colors.map(c =>
                  choice(c, filters.colors.includes(c), () => onChange({ ...filters, colors: toggled(filters.colors, c) }), DOTS[c]),
                ),
              )}
            <View style={[styles.row, styles.inset]}>
              <Text style={styles.rowLabel}>{t('Availability')}</Text>
              {choice('In stock only', filters.inStock, () => onChange({ ...filters, inStock: !filters.inStock }))}
            </View>
          </ScrollView>
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.clear, !countFilters(filters) && { opacity: 0.4 }]}
              disabled={!countFilters(filters)}
              onPress={() => onChange(NO_FILTERS)}
            >
              <Text style={styles.clearText}>{t('Clear')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.show} onPress={onClose}>
              <Text style={styles.showText}>{count === null ? t('Show products') : t('Show products ({n})', { n: count })}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  cover: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  outside: { flex: 1 },
  sheet: { maxHeight: '85%', backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 15, fontWeight: '800', color: '#1b0d15' },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginRight: -6 },
  label: { fontSize: 12, fontWeight: '700', color: '#6b6b6b', marginTop: 6, marginBottom: 6 },
  // The lines scroll to the edges of the sheet.
  body: { flexShrink: 1, marginHorizontal: -16 },
  bodyContent: { paddingBottom: 1 },
  inset: { paddingHorizontal: 16 },
  choices: { minHeight: 32, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  rowLabel: { fontSize: 12, fontWeight: '700', color: '#6b6b6b' },
  choice: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 11, borderRadius: 16, borderWidth: 1, borderColor: '#e5e5e5' },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  choiceActive: { backgroundColor: '#d60407', borderColor: '#d60407' },
  choiceText: { fontSize: 12, fontWeight: '600', color: '#1b0d15' },
  choiceTextActive: { color: '#fff' },
  footer: { flexDirection: 'row', gap: 8, marginTop: 12 },
  clear: { minHeight: 40, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: '#d60407', alignItems: 'center', justifyContent: 'center' },
  clearText: { color: '#d60407', fontWeight: '700', fontSize: 13 },
  show: { flex: 1, minHeight: 40, borderRadius: 20, backgroundColor: '#d60407', alignItems: 'center', justifyContent: 'center' },
  showText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});

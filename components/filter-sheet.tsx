// Sort and filter choices for the product list. They apply as they are tapped.

import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useLanguage } from '../lib/language';
import { NO_FILTERS, PRICES, SORTS, countFilters, type Filters } from '../lib/search';

type Props = {
  visible: boolean;
  filters: Filters;
  /** How many products the choices leave. Null while they load. */
  count: number | null;
  onChange: (filters: Filters) => void;
  onClose: () => void;
};

export function FilterSheet({ visible, filters, count, onChange, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const choice = (label: string, active: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      style={[styles.choice, active && styles.choiceActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onPress}
    >
      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{t(label)}</Text>
    </TouchableOpacity>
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
          <ScrollView style={{ flexShrink: 1 }}>
            <Text style={styles.label}>{t('Sort by')}</Text>
            <View style={styles.choices}>
              {SORTS.map(s => choice(s.label, filters.sort === s.id, () => onChange({ ...filters, sort: s.id })))}
            </View>
            <Text style={styles.label}>{t('Price')}</Text>
            <View style={styles.choices}>
              {PRICES.map(p => choice(p.label, filters.price === p.id, () => onChange({ ...filters, price: p.id })))}
            </View>
            <View style={styles.row}>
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
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  rowLabel: { fontSize: 12, fontWeight: '700', color: '#6b6b6b' },
  choice: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 16, borderWidth: 1, borderColor: '#e5e5e5' },
  choiceActive: { backgroundColor: '#d60407', borderColor: '#d60407' },
  choiceText: { fontSize: 12, fontWeight: '600', color: '#1b0d15' },
  choiceTextActive: { color: '#fff' },
  footer: { flexDirection: 'row', gap: 8, marginTop: 12 },
  clear: { minHeight: 40, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: '#d60407', alignItems: 'center', justifyContent: 'center' },
  clearText: { color: '#d60407', fontWeight: '700', fontSize: 13 },
  show: { flex: 1, minHeight: 40, borderRadius: 20, backgroundColor: '#d60407', alignItems: 'center', justifyContent: 'center' },
  showText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});

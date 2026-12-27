import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useLanguage } from '../lib/language';

const colors = { primary: '#d60407', background: '#fafafa', card: '#fff', text: '#1c0d15', muted: '#6b7280', border: '#e5e7eb', success: '#16A34A' };

/** Shown once Shopify has the order. */
export default function OrderPlacedScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { name, type, date, time, place } = useLocalSearchParams<Record<string, string>>();
  const pickup = type === 'Pickup';

  const details = [
    [t('Order number'), name],
    [t(pickup ? 'Pickup date' : 'Delivery date'), date],
    [t(pickup ? 'Pickup time' : 'Delivery time'), time],
    [t(pickup ? 'Pick up from' : 'Deliver to'), place],
  ].filter(([, value]) => value);

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <MaterialIcons name="check-circle" size={84} color={colors.success} />
        <Text style={styles.title}>{t('Thank you for your order!')}</Text>
        <Text style={styles.note}>{t('Shopify is sending your confirmation by email.')}</Text>
        {details.length > 0 && (
          <View style={styles.card}>
            {details.map(([label, value]) => (
              <View key={label} style={styles.row}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.value}>{value}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
      <TouchableOpacity style={styles.primary} onPress={() => router.replace('/myorders')}>
        <Text style={styles.primaryText}>{t('View my orders')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.secondary} onPress={() => router.dismissTo('/')}>
        <Text style={styles.secondaryText}>{t('Continue shopping')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, textAlign: 'center', marginTop: 16 },
  note: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 8 },
  card: { alignSelf: 'stretch', marginTop: 28, padding: 16, gap: 12, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  label: { fontSize: 13, color: colors.muted },
  value: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text, textAlign: 'right' },
  primary: { alignItems: 'center', paddingVertical: 15, borderRadius: 14, backgroundColor: colors.primary },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondary: { alignItems: 'center', paddingVertical: 14, marginTop: 6 },
  secondaryText: { color: colors.primary, fontSize: 15, fontWeight: '600' },
});

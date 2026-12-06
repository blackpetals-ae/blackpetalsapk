import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Linking,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCart } from '../lib/cart';
import { useAuth } from '../lib/auth';
import { formatPrice } from '../lib/shopify';
import { createShopifyCart, getOrders, saveAddress, type Address } from '../lib/account';

const colors = {
  primary: '#d60407',
  background: '#fafafa',
  card: '#FFFFFF',
  text: '#1c0d15',
  muted: '#6b7280',
  border: '#e5e7eb',
};

// Edit these to match the store's real delivery windows.
const TIME_SLOTS = ['9 AM – 1 PM', '1 PM – 5 PM', '5 PM – 9 PM'];
const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah'];

function nextDays(n: number) {
  const out: { value: string; label: string; sub: string }[] = [];
  const d = new Date();
  for (let i = 0; i < n; i++) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    const value = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    out.push({
      value,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : x.toLocaleDateString('en-GB', { weekday: 'short' }),
      sub: x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
    });
  }
  return out;
}

const emptyAddress = (first: string, last: string, phone: string): Address => ({
  firstName: first,
  lastName: last,
  phone,
  address1: '',
  address2: '',
  city: 'Dubai',
  province: 'Dubai',
  zip: '',
  country: 'United Arab Emirates',
});

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const { items, subtotal, currency, discountCode, clear, lineTotal } = useCart();
  const { token, customer, refresh } = useAuth();

  const days = useMemo(() => nextDays(14), []);
  const [date, setDate] = useState(days[1].value);
  const [slot, setSlot] = useState(TIME_SLOTS[0]);

  const saved = customer?.addresses ?? [];
  const [selectedId, setSelectedId] = useState<string | null>(customer?.defaultAddressId ?? saved[0]?.id ?? null);
  const [adding, setAdding] = useState(saved.length === 0);
  const [form, setForm] = useState<Address>(
    emptyAddress(customer?.firstName ?? '', customer?.lastName ?? '', customer?.phone ?? ''),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(subtotal);
  const [options, setOptions] = useState<{ title: string; cost: number }[]>([]);

  useEffect(() => {
    if (!token) router.replace({ pathname: '/signin', params: { next: '/checkout' } });
  }, [token]);

  // Ask Shopify for the real total and the delivery fees for the chosen address.
  const chosen = adding ? undefined : saved.find(a => a.id === selectedId);
  useEffect(() => {
    if (!items.length) return;
    createShopifyCart({ items, discountCodes: discountCode ? [discountCode] : [], address: chosen })
      .then(c => {
        setTotal(c.total);
        setOptions(c.deliveryOptions);
      })
      .catch(() => setTotal(subtotal));
  }, [items, discountCode, subtotal, chosen]);

  const set = (k: keyof Address, v: string) => setForm(f => ({ ...f, [k]: v }));

  const pay = async () => {
    if (!token) return;
    setError('');
    let address: Address | undefined;
    if (adding) {
      if (!form.firstName.trim() || !form.phone.trim() || !form.address1.trim()) {
        setError("Please enter the recipient's name, phone and address.");
        return;
      }
    } else {
      address = saved.find(a => a.id === selectedId);
      if (!address) {
        setError('Please choose a delivery address.');
        return;
      }
    }
    setBusy(true);
    try {
      if (adding) {
        // Saved once on the customer's Shopify account, reusable for next time.
        const id = await saveAddress(token, form, true);
        address = { ...form, id };
        await refresh();
        setAdding(false);
        setSelectedId(id);
      }
      const startedAt = Date.now();
      const cart = await createShopifyCart({
        items,
        discountCodes: discountCode ? [discountCode] : [],
        customerEmail: customer?.email,
        address,
        deliveryDate: date,
        deliveryTime: slot,
        recipientName: `${address!.firstName} ${address!.lastName}`.trim(),
        recipientPhone: address!.phone,
      });

      let WebBrowser: any = null;
      try {
        WebBrowser = require('expo-web-browser');
      } catch {}
      if (WebBrowser?.openBrowserAsync) await WebBrowser.openBrowserAsync(cart.checkoutUrl);
      else await Linking.openURL(cart.checkoutUrl);

      // Back from the browser: did an order get created?
      const orders = await getOrders(token).catch(() => []);
      const placed = orders.some(o => new Date(o.processedAt).getTime() >= startedAt - 60_000);
      if (placed) {
        clear();
        router.replace('/myorders');
      } else {
        Alert.alert('Payment not completed', 'Your cart is still saved. You can try again whenever you are ready.');
      }
    } catch (e: any) {
      setError(e.message ?? 'Could not start checkout.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <MaterialIcons name="arrow-back-ios" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Delivery details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 120 }}>
        <Text style={styles.h}>Delivery date</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {days.map(d => (
            <TouchableOpacity
              key={d.value}
              style={[styles.dateChip, date === d.value && styles.chipActive]}
              onPress={() => setDate(d.value)}
            >
              <Text style={[styles.chipText, date === d.value && styles.chipTextActive]}>{d.label}</Text>
              <Text style={[styles.chipSub, date === d.value && styles.chipTextActive]}>{d.sub}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={styles.row}>
          {TIME_SLOTS.map(t => (
            <TouchableOpacity key={t} style={[styles.slot, slot === t && styles.chipActive]} onPress={() => setSlot(t)}>
              <Text style={[styles.chipText, slot === t && styles.chipTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.h, { marginTop: 24 }]}>Deliver to</Text>
        {saved.map(a => (
          <TouchableOpacity
            key={a.id}
            style={[styles.addrCard, !adding && selectedId === a.id && styles.addrActive]}
            onPress={() => {
              setSelectedId(a.id ?? null);
              setAdding(false);
            }}
          >
            <MaterialIcons
              name={!adding && selectedId === a.id ? 'radio-button-checked' : 'radio-button-unchecked'}
              size={22}
              color={colors.primary}
            />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.addrName}>{`${a.firstName} ${a.lastName}`.trim()} · {a.phone}</Text>
              <Text style={styles.addrLine}>{[a.address1, a.address2, a.city].filter(Boolean).join(', ')}</Text>
            </View>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={[styles.addrCard, adding && styles.addrActive]} onPress={() => setAdding(true)}>
          <MaterialIcons name="add-circle-outline" size={22} color={colors.primary} />
          <Text style={[styles.addrName, { marginLeft: 10 }]}>Add a new address</Text>
        </TouchableOpacity>

        {adding && (
          <View style={styles.form}>
            <View style={styles.row}>
              <TextInput style={[styles.input, { flex: 1 }]} placeholder="Recipient first name" value={form.firstName} onChangeText={v => set('firstName', v)} />
              <TextInput style={[styles.input, { flex: 1 }]} placeholder="Last name" value={form.lastName} onChangeText={v => set('lastName', v)} />
            </View>
            <TextInput style={styles.input} placeholder="Recipient phone (+971…)" keyboardType="phone-pad" value={form.phone} onChangeText={v => set('phone', v)} />
            <TextInput style={styles.input} placeholder="Street / area / building" value={form.address1} onChangeText={v => set('address1', v)} />
            <TextInput style={styles.input} placeholder="Apartment / villa / floor (optional)" value={form.address2} onChangeText={v => set('address2', v)} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {EMIRATES.map(em => (
                <TouchableOpacity
                  key={em}
                  style={[styles.slot, { marginRight: 8 }, form.province === em && styles.chipActive]}
                  onPress={() => setForm(f => ({ ...f, city: em, province: em }))}
                >
                  <Text style={[styles.chipText, form.province === em && styles.chipTextActive]}>{em}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Text style={styles.note}>This address is saved to your account for faster reordering.</Text>
          </View>
        )}

        <Text style={[styles.h, { marginTop: 24 }]}>Order summary</Text>
        <View style={styles.summary}>
          {items.map(i => (
            <View key={i.lineId} style={{ marginBottom: 10 }}>
              <View style={styles.sumRow}>
                <Text style={styles.sumName} numberOfLines={2}>{i.quantity} × {i.name}</Text>
                <Text style={styles.sumName}>{formatPrice(lineTotal(i), i.currency)}</Text>
              </View>
              {i.addOns.length > 0 && <Text style={styles.sumSub}>+ {i.addOns.map(a => a.name).join(', ')}</Text>}
              {!!i.message && <Text style={styles.sumSub}>Message: “{i.message}”</Text>}
            </View>
          ))}
          <View style={styles.sumRow}>
            <Text style={styles.sumSub}>Subtotal</Text>
            <Text style={styles.sumSub}>{formatPrice(subtotal, currency)}</Text>
          </View>
          {!!discountCode && (
            <View style={styles.sumRow}>
              <Text style={styles.sumSub}>Discount ({discountCode})</Text>
              <Text style={[styles.sumSub, { color: '#2D6A4F' }]}>-{formatPrice(Math.max(0, subtotal - total), currency)}</Text>
            </View>
          )}
          <View style={[styles.sumRow, { marginTop: 6 }]}>
            <Text style={styles.sumTotal}>Total</Text>
            <Text style={styles.sumTotal}>{formatPrice(total, currency)}</Text>
          </View>
          {options.length > 0 && (
            <View style={{ marginTop: 8 }}>
              <Text style={styles.sumSub}>Delivery options (choose on the payment page)</Text>
              {options.map(o => (
                <View key={o.title} style={styles.sumRow}>
                  <Text style={styles.sumSub}>{o.title.replace(/\*/g, '')}</Text>
                  <Text style={styles.sumSub}>{o.cost === 0 ? 'Free' : formatPrice(o.cost, currency)}</Text>
                </View>
              ))}
            </View>
          )}
          <Text style={styles.note}>Final delivery fee and taxes are confirmed on the secure payment page.</Text>
        </View>

        {!!error && <Text style={{ color: colors.primary, marginTop: 12 }}>{error}</Text>}
      </ScrollView>

      <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity style={[styles.payBtn, busy && { opacity: 0.6 }]} disabled={busy || !items.length} onPress={pay}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.payText}>Continue to secure payment</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, height: 52 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  h: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  dateChip: { width: 76, paddingVertical: 10, marginRight: 8, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  slot: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  chipSub: { fontSize: 12, color: colors.muted },
  chipTextActive: { color: '#fff' },
  addrCard: { flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 8, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  addrActive: { borderColor: colors.primary },
  addrName: { fontSize: 14, fontWeight: '600', color: colors.text },
  addrLine: { fontSize: 13, color: colors.muted, marginTop: 2 },
  form: { marginTop: 4, gap: 8 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text },
  note: { fontSize: 12, color: colors.muted, marginTop: 6 },
  summary: { backgroundColor: colors.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.border },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  sumName: { fontSize: 14, fontWeight: '600', color: colors.text, flexShrink: 1 },
  sumSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  sumTotal: { fontSize: 16, fontWeight: '800', color: colors.text },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border },
  payBtn: { backgroundColor: colors.primary, borderRadius: 14, height: 52, alignItems: 'center', justifyContent: 'center' },
  payText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});

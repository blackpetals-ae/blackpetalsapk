import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCart } from '../lib/cart';
import { useAuth } from '../lib/auth';
import { formatPrice } from '../lib/shopify';
import { NO_DISCOUNT, createShopifyCart, getDeliveryFee, getOrders, saveAddress, type Address } from '../lib/account';
import type { AppConfig } from '../lib/appConfig';
import { useAppConfig } from '../lib/appConfigContext';
import { useLanguage } from '../lib/language';
import { usePullToRefresh } from '../lib/usePullToRefresh';
import { deliveryDays, emirateCode, normalizePhone, slotsFor, type DeliveryType } from '../lib/delivery';
import {
  SHORT_CHECK_DELAYS_MS,
  findNewOrder,
  getPendingPayment,
  openPaymentPage,
  setPendingPayment,
  type PendingPayment,
} from '../lib/payment';

const colors = {
  primary: '#d60407',
  background: '#fafafa',
  card: '#FFFFFF',
  text: '#1c0d15',
  muted: '#6b7280',
  border: '#e5e7eb',
};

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
  const { t } = useLanguage();
  const { items, subtotal, currency, discountCode, clear, lineTotal } = useCart();
  const { token, customer, refresh, getToken } = useAuth();

  const { config, refresh: refreshConfig, refreshCount } = useAppConfig();
  const refreshControl = usePullToRefresh();
  const { store, timeSlots, emirates, pickupShops } = config;

  const [pickedType, setType] = useState<DeliveryType>('Delivery');
  const type = config.pickupEnabled ? pickedType : 'Delivery';
  const [shop, setShop] = useState('');
  // Worked out on every render so slots that have passed disappear.
  const days = deliveryDays(store, timeSlots);
  const [pickedDate, setDate] = useState('');
  const [pickedSlot, setSlot] = useState('');
  const date = days.some(d => d.value === pickedDate) ? pickedDate : days[0]?.value ?? '';
  const slots = date ? slotsFor(date, timeSlots) : [];
  const slot = slots.includes(pickedSlot) ? pickedSlot : '';

  const saved = customer?.addresses ?? [];
  const [selectedId, setSelectedId] = useState<string | null>(customer?.defaultAddressId ?? saved[0]?.id ?? null);
  const [adding, setAdding] = useState(saved.length === 0);
  const [typed, setForm] = useState<Address>(
    emptyAddress(customer?.firstName ?? '', customer?.lastName ?? '', customer?.phone ?? ''),
  );
  // The new address starts in Dubai, which the shop may have switched off.
  const province = emirates.find(e => e === typed.province) ?? emirates[0];
  const form: Address = province === typed.province ? typed : { ...typed, city: province, province };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [itemsTotal, setItemsTotal] = useState(subtotal);
  const [{ discount, discountNames }, setDiscount] = useState(NO_DISCOUNT);
  const [fee, setFee] = useState<number | null>(null);
  const [pending, setPending] = useState(() => getPendingPayment(customer?.id));

  useEffect(() => {
    if (!token) router.replace({ pathname: '/signin', params: { next: '/checkout' } });
  }, [token]);

  // Ask Shopify for the total after discounts, and for the delivery fee to the chosen emirate.
  const emirate = adding ? form.province : saved.find(a => a.id === selectedId)?.province;
  useEffect(() => {
    if (!items.length) return;
    let current = true;
    createShopifyCart({ items, discountCodes: discountCode ? [discountCode] : [] })
      .then(c => {
        if (!current) return;
        setItemsTotal(c.total);
        setDiscount(c);
      })
      .catch(() => {
        if (!current) return;
        setItemsTotal(subtotal);
        setDiscount(NO_DISCOUNT);
      });
    return () => {
      current = false;
    };
  }, [items, discountCode, subtotal, refreshCount]);
  useEffect(() => {
    let current = true;
    getDeliveryFee(items, discountCode ? [discountCode] : [], emirate).then(f => current && setFee(f));
    return () => {
      current = false;
    };
  }, [items, discountCode, emirate, refreshCount]);

  const pickup = type === 'Pickup';
  const pickedShop = pickupShops.find(p => p.name === shop);
  const shopDetails = [pickedShop?.phone, pickedShop?.hours].filter(Boolean).join(' · ');
  const total = itemsTotal + (pickup ? 0 : fee ?? 0);

  const set = (k: keyof Address, v: string) => setForm(f => ({ ...f, [k]: v }));

  const remember = (p: PendingPayment | null) => {
    setPendingPayment(p);
    setPending(p);
  };

  // Empties the cart and thanks the customer.
  const finish = (p: PendingPayment, orderName: string) => {
    remember(null);
    clear();
    router.replace({ pathname: '/orderplaced', params: { name: orderName, ...p.delivery } });
  };

  // True when the order exists.
  const checkPayment = async (p: PendingPayment, delays?: number[]) => {
    const order = await findNewOrder(p, getToken, delays);
    if (!order) return false;
    finish(p, order.name);
    return true;
  };

  const openPayment = async (p: PendingPayment) => {
    const before = pending;
    remember(p);
    const result = await openPaymentPage(p.checkoutUrl, t('Secure payment'));
    if (result.outcome === 'placed') {
      finish(p, result.orderName);
    } else if (result.outcome === 'not-loaded') {
      // Nothing was paid this time, so only an earlier payment is still in question.
      remember(before);
      throw new Error('The payment page did not open. Please check your internet connection and try again.');
    } else {
      await checkPayment(p, result.outcome === 'closed' ? SHORT_CHECK_DELAYS_MS : undefined);
    }
  };

  const run = async (work: () => Promise<unknown>) => {
    setError('');
    setBusy(true);
    try {
      await work();
    } catch (e: any) {
      setError(t(e.message ?? 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  // Checked against settings read just now, which can be newer than what is on screen.
  const validate = (current: AppConfig): string => {
    if (!current.store.ordersOpen) return current.store.closedMessage;
    if (!days.length) return 'There are no dates to choose right now. Please check back soon.';
    if (!slot) return pickup ? 'Please choose a pickup time.' : 'Please choose a delivery time.';
    const stillOpen =
      deliveryDays(current.store, current.timeSlots).some(d => d.value === date) &&
      slotsFor(date, current.timeSlots).includes(slot);
    if (!stillOpen) return 'That time is no longer available. Please choose another.';
    if (pickup) {
      if (!current.pickupEnabled) return 'Pickup is not available right now. Please choose delivery.';
      return shop ? '' : 'Please choose a shop to pick up from.';
    }
    const address = adding ? form : saved.find(a => a.id === selectedId);
    if (!address) return 'Please choose a delivery address.';
    const code = emirateCode(address.province);
    if (code && !current.emirates.some(e => emirateCode(e) === code))
      return t('We only deliver to {places} right now. Please choose another address.', { places: current.emirates.map(e => t(e)).join(', ') });
    if (!adding) return '';
    if (!form.firstName.trim() || !form.phone.trim() || !form.address1.trim())
      return "Please enter the recipient's name, phone and address.";
    if (!normalizePhone(form.phone)) return 'Please check the phone number, for example 050 123 4567.';
    return '';
  };

  const pay = async () => {
    await run(async () => {
      const problem = validate(await refreshConfig());
      if (problem) throw new Error(problem);

      // An earlier payment may have gone through since; never charge for it twice.
      if (pending && (await checkPayment(pending, [0]))) return;

      const accessToken = await getToken();
      if (!accessToken) throw new Error('Please sign in again to continue.');

      let address: Address | undefined;
      if (!pickup && adding) {
        // Saved once on the customer's Shopify account, reusable for next time.
        const entered = { ...form, phone: normalizePhone(form.phone)! };
        const id = await saveAddress(accessToken, entered, true);
        address = { ...entered, id };
        await refresh();
        setAdding(false);
        setSelectedId(id);
      } else if (!pickup) {
        address = saved.find(a => a.id === selectedId);
      }
      const recipient = address ?? customer;

      const [cart, knownOrderIds] = await Promise.all([
        createShopifyCart({
          items,
          discountCodes: discountCode ? [discountCode] : [],
          customerEmail: customer?.email,
          address,
          deliveryType: type,
          pickupLocation: pickup ? shop : undefined,
          deliveryDate: date,
          deliveryTime: slot,
          recipientName: `${recipient?.firstName ?? ''} ${recipient?.lastName ?? ''}`.trim(),
          recipientPhone: recipient?.phone,
        }),
        getOrders(accessToken)
          .then(orders => orders.map(o => o.id))
          .catch(() => null),
      ]);
      await openPayment({
        customerId: customer?.id,
        checkoutUrl: cart.checkoutUrl,
        startedAt: Date.now(),
        knownOrderIds,
        delivery: {
          type,
          date,
          time: slot,
          place: pickup ? pickedShop?.label ?? shop : [address?.address1, address?.address2, address?.city].filter(Boolean).join(', '),
        },
      });
    });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <MaterialIcons name="arrow-back-ios" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('Delivery details')}</Text>
        <View style={{ width: 40 }} />
      </View>

      {pending && !busy && (
        <View style={styles.pending}>
          <Text style={styles.addrName}>{t("We can't see your order yet")}</Text>
          <Text style={styles.addrLine}>
            {t(
              "If you have paid, please don't pay again. Your order can take a minute to appear, and Shopify emails you a confirmation. If you left before paying, your cart is still saved.",
            )}
          </Text>
          <View style={styles.wrap}>
            <TouchableOpacity style={styles.slot} onPress={() => run(() => checkPayment(pending))}>
              <Text style={styles.chipText}>{t('Check again')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.slot} onPress={() => run(() => openPayment(pending))}>
              <Text style={styles.chipText}>{t('Back to payment page')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.slot} onPress={() => router.push('/myorders')}>
              <Text style={styles.chipText}>{t('My orders')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView refreshControl={refreshControl} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 120 }}>
        {config.pickupEnabled && (
          <View style={[styles.row, { marginBottom: 20 }]}>
            {(['Delivery', 'Pickup'] as const).map(option => (
              <TouchableOpacity key={option} style={[styles.slot, styles.typeChip, type === option && styles.chipActive]} onPress={() => setType(option)}>
                <Text style={[styles.chipText, type === option && styles.chipTextActive]}>{t(option === 'Pickup' ? 'Pick up from a shop' : option)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={styles.h}>{t(pickup ? 'Pickup date' : 'Delivery date')}</Text>
        {!days.length && <Text style={styles.note}>{t('There are no dates to choose right now. Please check back soon.')}</Text>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {days.map(d => (
            <TouchableOpacity
              key={d.value}
              style={[styles.dateChip, date === d.value && styles.chipActive]}
              onPress={() => setDate(d.value)}
            >
              <Text style={[styles.chipText, date === d.value && styles.chipTextActive]}>{t(d.label)}</Text>
              <Text style={[styles.chipSub, date === d.value && styles.chipTextActive]}>{d.sub.replace(/[a-z]+/i, month => t(month))}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <Text style={styles.h}>{t(pickup ? 'Pickup time' : 'Delivery time')}</Text>
        <View style={styles.wrap}>
          {slots.map(time => (
            <TouchableOpacity key={time} style={[styles.slot, slot === time && styles.chipActive]} onPress={() => setSlot(time)}>
              <Text style={[styles.chipText, slot === time && styles.chipTextActive]}>{time}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {pickup ? (
          <>
            <Text style={[styles.h, { marginTop: 24 }]}>{t('Pick up from')}</Text>
            <View style={styles.wrap}>
              {pickupShops.map(p => (
                <TouchableOpacity key={p.name} style={[styles.slot, shop === p.name && styles.chipActive]} onPress={() => setShop(p.name)}>
                  <Text style={[styles.chipText, shop === p.name && styles.chipTextActive]}>{p.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {!!shopDetails && <Text style={styles.note}>{shopDetails}</Text>}
          </>
        ) : (
          <>
            <Text style={[styles.h, { marginTop: 24 }]}>{t('Deliver to')}</Text>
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
              <Text style={[styles.addrName, { marginLeft: 10 }]}>{t('Add a new address')}</Text>
            </TouchableOpacity>

            {adding && (
              <View style={styles.form}>
                <View style={styles.row}>
                  <TextInput style={[styles.input, { flex: 1 }]} placeholder={t('Recipient first name')} value={form.firstName} onChangeText={v => set('firstName', v)} />
                  <TextInput style={[styles.input, { flex: 1 }]} placeholder={t('Last name')} value={form.lastName} onChangeText={v => set('lastName', v)} />
                </View>
                <TextInput style={styles.input} placeholder={t('Recipient phone (050 123 4567)')} keyboardType="phone-pad" value={form.phone} onChangeText={v => set('phone', v)} />
                <TextInput style={styles.input} placeholder={t('Street / area / building')} value={form.address1} onChangeText={v => set('address1', v)} />
                <TextInput style={styles.input} placeholder={t('Apartment / villa / floor (optional)')} value={form.address2} onChangeText={v => set('address2', v)} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {emirates.map(em => (
                    <TouchableOpacity
                      key={em}
                      style={[styles.slot, { marginRight: 8 }, form.province === em && styles.chipActive]}
                      onPress={() => setForm(f => ({ ...f, city: em, province: em }))}
                    >
                      <Text style={[styles.chipText, form.province === em && styles.chipTextActive]}>{t(em)}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <Text style={styles.note}>{t('This address is saved to your account for faster reordering.')}</Text>
              </View>
            )}
          </>
        )}

        <Text style={[styles.h, { marginTop: 24 }]}>{t('Order summary')}</Text>
        <View style={styles.summary}>
          {items.map(i => (
            <View key={i.lineId} style={{ marginBottom: 10 }}>
              <View style={styles.sumRow}>
                <Text style={styles.sumName} numberOfLines={2}>{i.quantity} × {i.name}</Text>
                <Text style={styles.sumName}>{formatPrice(lineTotal(i), i.currency)}</Text>
              </View>
              {i.addOns.length > 0 && <Text style={styles.sumSub}>+ {i.addOns.map(a => a.name).join(', ')}</Text>}
              {!!i.message && <Text style={styles.sumSub}>{t('Message')}: “{i.message}”</Text>}
            </View>
          ))}
          <View style={styles.sumRow}>
            <Text style={styles.sumSub}>{t('Subtotal')}</Text>
            <Text style={styles.sumSub}>{formatPrice(subtotal, currency)}</Text>
          </View>
          {discount > 0 && (
            <View style={styles.sumRow}>
              <Text style={styles.sumSub}>{t('Discount')}{discountNames.length > 0 && ` (${discountNames.join(', ')})`}</Text>
              <Text style={[styles.sumSub, { color: '#2D6A4F' }]}>-{formatPrice(discount, currency)}</Text>
            </View>
          )}
          <View style={styles.sumRow}>
            <Text style={styles.sumSub}>{t(pickup ? 'Shop pickup' : 'Delivery')}</Text>
            <Text style={styles.sumSub}>
              {pickup || fee === 0 ? t('Free') : fee === null ? t('Shown on the payment page') : formatPrice(fee, currency)}
            </Text>
          </View>
          <View style={[styles.sumRow, { marginTop: 6 }]}>
            <Text style={styles.sumTotal}>{t('Total')}</Text>
            <Text style={styles.sumTotal}>{formatPrice(total, currency)}</Text>
          </View>
          {!!store.checkoutNote && <Text style={styles.note}>{t(store.checkoutNote)}</Text>}
        </View>
      </ScrollView>

      <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
        {!!(error || !store.ordersOpen) && (
          <Text style={{ color: colors.primary, marginBottom: 10 }}>{error || t(store.closedMessage)}</Text>
        )}
        <TouchableOpacity
          style={[styles.payBtn, (busy || !store.ordersOpen) && { opacity: 0.6 }]}
          disabled={busy || !items.length || !store.ordersOpen}
          onPress={pay}
        >
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.payText}>{t('Continue to secure payment')}</Text>}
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
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  typeChip: { flex: 1, alignItems: 'center' },
  pending: { padding: 14, marginHorizontal: 16, marginBottom: 4, gap: 8, borderRadius: 12, backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#FDBA74' },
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

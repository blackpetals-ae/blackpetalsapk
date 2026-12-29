import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import { useAuth } from '../lib/auth';
import { deleteAddress } from '../lib/account';
import { APP_VERSION } from '../lib/changelog';
import { useAppConfig } from '../lib/appConfigContext';
import { useLanguage } from '../lib/language';
import { usePullToRefresh } from '../lib/usePullToRefresh';
import { DELETE_ACCOUNT_URL, openUrl, supportUrls } from '../lib/links';

const primary = '#d60407';
const text = '#1c0d15';
const muted = '#6b7280';

// The update log and update number are for testing, so customers' installs don't show them.
const isStoreBuild = Updates.channel === 'production';

const Row = ({ icon, label, onPress, value }: { icon: any; label: string; onPress: () => void; value?: string }) => {
  const { t } = useLanguage();
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.rowIcon}>
        <MaterialIcons name={icon} size={22} color={primary} />
      </View>
      <Text style={styles.rowLabel}>{t(label)}</Text>
      {!!value && <Text style={{ color: muted, marginRight: 4 }}>{value}</Text>}
      <MaterialIcons name="chevron-right" size={22} color="#cbd5e1" />
    </TouchableOpacity>
  );
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { customer, token, signOut, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const { support } = useAppConfig().config;
  const contact = supportUrls(support);
  const refreshControl = usePullToRefresh();
  const instagram = support.instagram && `https://instagram.com/${encodeURIComponent(support.instagram)}`;

  const name = customer ? `${customer.firstName} ${customer.lastName}`.trim() : '';
  const initial = (name || customer?.email || '?').charAt(0).toUpperCase();

  const removeAddress = (id?: string) => {
    if (!id || !token) return;
    Alert.alert(t('Delete address?'), t('This removes it from your account.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Delete'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteAddress(token, id);
            await refresh();
          } catch (e: any) {
            Alert.alert(t('Could not delete'), e.message ?? t('Try again'));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const logout = async () => {
    await signOut();
    router.replace('/signin');
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#fafafa' }}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 8 }}>
          <MaterialIcons name="arrow-back" size={24} color={text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('My Account')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView refreshControl={refreshControl} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        {customer ? (
          <>
            <View style={styles.hero}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initial}</Text>
              </View>
              <Text style={styles.name}>{name || t('Welcome')}</Text>
              <Text style={styles.email}>{customer.email}</Text>
              {!!customer.phone && <Text style={styles.email}>{customer.phone}</Text>}
              <TouchableOpacity
                onPress={() => Linking.openURL('https://blackpetals.ae/account')}
                style={{ marginTop: 10 }}
              >
                <Text style={{ color: primary, fontWeight: '600' }}>{t('Edit name / email on website')}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.section}>{t('Orders')}</Text>
            <View style={styles.card}>
              <Row icon="local-florist" label="My orders" onPress={() => router.push('/myorders')} />
              <Row icon="local-shipping" label="Track an order" onPress={() => router.push('/trackorder')} />
            </View>

            <Text style={styles.section}>{t('Saved addresses')}</Text>
            <View style={styles.card}>
              {customer.addresses.length === 0 && (
                <Text style={{ color: muted, padding: 16 }}>
                  {t('No saved addresses yet. You can save one while checking out.')}
                </Text>
              )}
              {customer.addresses.map(a => (
                <View key={a.id} style={styles.addr}>
                  <MaterialIcons name="place" size={22} color={primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: text, fontWeight: '600' }}>
                      {`${a.firstName} ${a.lastName}`.trim()}
                      {a.id === customer.defaultAddressId ? `  · ${t('Default')}` : ''}
                    </Text>
                    <Text style={{ color: muted, marginTop: 2 }}>
                      {[a.address1, a.address2, a.city].filter(Boolean).join(', ')}
                    </Text>
                    {!!a.phone && <Text style={{ color: muted }}>{a.phone}</Text>}
                  </View>
                  <TouchableOpacity disabled={busy} onPress={() => removeAddress(a.id)} style={{ padding: 6 }}>
                    <MaterialIcons name="delete-outline" size={22} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.hero}>
            <View style={styles.avatar}>
              <MaterialIcons name="person" size={44} color={primary} />
            </View>
            <Text style={styles.name}>{t('Guest')}</Text>
            <Text style={styles.email}>{t('Sign in to see your orders, tracking and saved addresses.')}</Text>
            <TouchableOpacity style={styles.cta} onPress={() => router.push('/signin')}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>{t('Sign in / Create account')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {!!(contact.whatsapp || contact.phone || contact.email || instagram) && (
          <>
            <Text style={styles.section}>{t('Contact us')}</Text>
            <View style={styles.card}>
              {!!contact.whatsapp && <Row icon="chat" label="WhatsApp" onPress={() => openUrl(contact.whatsapp)} />}
              {!!contact.phone && <Row icon="phone" label="Call us" value={support.phone} onPress={() => openUrl(contact.phone)} />}
              {!!contact.email && <Row icon="mail-outline" label="Email" value={support.email} onPress={() => openUrl(contact.email)} />}
              {!!instagram && <Row icon="photo-camera" label="Instagram" value={`@${support.instagram}`} onPress={() => openUrl(instagram)} />}
            </View>
          </>
        )}

        <Text style={styles.section}>{t('About')}</Text>
        <View style={styles.card}>
          {!isStoreBuild && (
            <Row icon="history" label="Update log" value={`v${APP_VERSION}`} onPress={() => router.push('/updatelog')} />
          )}
          {!!support.privacyUrl && (
            <Row icon="policy" label={support.termsUrl ? 'Privacy policy' : 'Terms & privacy'} onPress={() => openUrl(support.privacyUrl)} />
          )}
          {!!support.termsUrl && <Row icon="description" label="Terms of service" onPress={() => openUrl(support.termsUrl)} />}
          <Row icon="delete-outline" label="Delete my account" onPress={() => openUrl(DELETE_ACCOUNT_URL)} />
        </View>
        <Text style={styles.build}>
          {t('Version')} {APP_VERSION}
          {!isStoreBuild && ` · ${Updates.updateId ? `update ${Updates.updateId.slice(0, 8)}` : 'embedded build'}`}
        </Text>

        {customer && (
          <TouchableOpacity style={styles.logout} onPress={logout} activeOpacity={0.8}>
            <MaterialIcons name="logout" size={22} color="#ef4444" />
            <Text style={{ color: '#ef4444', fontWeight: '700', fontSize: 16 }}>{t('Sign out')}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 8 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: text },
  hero: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 24 },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: 'rgba(214,4,7,0.1)', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 36, fontWeight: '700', color: primary },
  name: { fontSize: 24, fontWeight: '700', color: text, marginTop: 12 },
  email: { color: muted, marginTop: 4, textAlign: 'center' },
  cta: { backgroundColor: primary, paddingHorizontal: 24, paddingVertical: 14, borderRadius: 12, marginTop: 16 },
  section: { marginHorizontal: 20, marginTop: 16, marginBottom: 8, color: muted, fontWeight: '700', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.8 },
  card: { marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(236,72,153,0.1)', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 58, gap: 14 },
  rowIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(214,4,7,0.1)', alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontSize: 16, color: text, fontWeight: '500' },
  addr: { flexDirection: 'row', gap: 12, padding: 16, alignItems: 'flex-start', borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  build: { textAlign: 'center', color: muted, fontSize: 12, marginTop: 12 },
  logout: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', margin: 16, marginTop: 20, paddingVertical: 14, borderRadius: 14, backgroundColor: 'rgba(239,68,68,0.06)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.15)' },
});

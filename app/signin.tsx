import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../lib/auth';
import { useAppConfig } from '../lib/appConfigContext';
import { useLanguage } from '../lib/language';
import { CLIENT_ID } from '../lib/customerAuth';

const primary = '#d60407';

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { signIn } = useAuth();
  const { brand } = useAppConfig().config;
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleContinue = async () => {
    setBusy(true);
    setError('');
    try {
      await signIn();
      router.replace((next as any) || '/(tabs)');
    } catch (e: any) {
      if (e.message !== 'cancelled') setError(e.message ?? 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.logo}>
        <MaterialCommunityIcons name="flower-tulip" size={56} color={primary} />
        <Text style={styles.brand}>{brand.appName}</Text>
        <Text style={styles.tagline}>{t(brand.signinTagline)}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>{t('Sign in or create account')}</Text>
        <Text style={styles.sub}>
          {t(
            'Enter your email on the next screen and Shopify will send you a one-time code. No password to remember. New here? Your account is created automatically.',
          )}
        </Text>

        {!!error && <Text style={styles.error}>{t(error)}</Text>}
        {!CLIENT_ID && (
          <Text style={styles.error}>Login isn't configured in this build yet (missing client ID).</Text>
        )}

        <TouchableOpacity style={[styles.btn, busy && { opacity: 0.6 }]} disabled={busy} onPress={handleContinue} activeOpacity={0.9}>
          <LinearGradient colors={['#d60407', '#ef4a4c']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.grad}>
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <MaterialIcons name="mail-outline" size={22} color="#fff" />
                <Text style={styles.btnText}>{t('Continue with email')}</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={{ alignItems: 'center', padding: 12 }} onPress={() => router.replace('/(tabs)')}>
        <Text style={{ color: '#6b6b6b' }}>{t('Browse as guest')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f5f7', paddingHorizontal: 24, justifyContent: 'space-between' },
  logo: { alignItems: 'center', marginTop: 24 },
  brand: { fontSize: 28, fontWeight: '700', color: '#1d0c15', marginTop: 6, fontFamily: Platform.select({ ios: 'Baskerville-Bold', default: 'serif' }) },
  tagline: { color: primary, fontSize: 13, marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 22, borderWidth: 1, borderColor: 'rgba(214,4,7,0.15)', elevation: 4 },
  title: { fontSize: 20, fontWeight: '700', color: '#1d0c15', marginBottom: 8 },
  sub: { color: '#6b6b6b', lineHeight: 20, marginBottom: 18 },
  error: { color: primary, marginBottom: 12 },
  btn: { borderRadius: 12, overflow: 'hidden' },
  grad: { height: 54, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});

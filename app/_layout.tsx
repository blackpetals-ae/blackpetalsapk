import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import * as Updates from 'expo-updates';
import { useEffect } from 'react';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { CartProvider } from '@/lib/cart';
import { AuthProvider } from '@/lib/auth';
import { AppConfigProvider } from '@/lib/appConfigContext';
import { SaleProvider } from '@/lib/sale';
import { LanguageProvider } from '@/lib/language';
import { WishlistProvider } from '@/lib/wishlist';
import { UpdateGate } from '@/components/update-gate';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  // Apply over-the-air updates right away instead of on the next launch.
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    (async () => {
      try {
        const r = await Updates.checkForUpdateAsync();
        if (r.isAvailable) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch {}
    })();
  }, []);

  return (
    <LanguageProvider>
    <AppConfigProvider>
    <SaleProvider>
    <AuthProvider>
    <CartProvider>
    <WishlistProvider>
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="Splash" options={{ headerShown: false }} />
        <Stack.Screen name="signin" options={{ headerShown: false }} />
        <Stack.Screen name="signup" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="category" options={{ headerShown: false }} />
        <Stack.Screen name="collections" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="wishlist" options={{ headerShown: false }} />
        <Stack.Screen name="page" options={{ headerShown: false }} />
        <Stack.Screen name="productdetails" options={{ headerShown: false }} />
        <Stack.Screen name="myorders" options={{ headerShown: false }} />
        <Stack.Screen name="trackorder" options={{ headerShown: false }} />
        <Stack.Screen name="orderreceipt" options={{ headerShown: false }} />
        <Stack.Screen name="checkout" options={{ headerShown: false }} />
        <Stack.Screen name="orderplaced" options={{ headerShown: false }} />
        <Stack.Screen name="cart" options={{ headerShown: false }} />
        <Stack.Screen name="profile" options={{ headerShown: false }} />
        <Stack.Screen name="updatelog" options={{ headerShown: false }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
      </Stack>
      <UpdateGate />
      <StatusBar style="auto" />
    </ThemeProvider>
    </WishlistProvider>
    </CartProvider>
    </AuthProvider>
    </SaleProvider>
    </AppConfigProvider>
    </LanguageProvider>
  );
}

import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { isOlder } from '../lib/appConfig';
import { useAppConfig } from '../lib/appConfigContext';
import { openUrl } from '../lib/links';

// The version installed from the store. Updates sent over the air don't change it.
const INSTALLED = Updates.runtimeVersion || Constants.expoConfig?.version || '';

/**
 * Covers the app when the App Studio asks for a newer store version. It needs a store
 * link for this phone: without one the customer would be stuck.
 */
export function UpdateGate() {
  const { updates, brand } = useAppConfig().config;
  const storeUrl = Platform.OS === 'ios' ? updates.iosUrl : updates.androidUrl;
  if (!updates.minVersion || !storeUrl || !INSTALLED || !isOlder(INSTALLED, updates.minVersion)) return null;

  return (
    <View style={styles.cover}>
      <Text style={styles.brand}>{brand.appName}</Text>
      <Text style={styles.title}>Please update</Text>
      <Text style={styles.message}>{updates.message}</Text>
      <TouchableOpacity style={styles.button} onPress={() => openUrl(storeUrl)}>
        <Text style={styles.buttonText}>Update now</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    elevation: 1000,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  brand: { fontSize: 22, fontWeight: '800', color: '#d60407', marginBottom: 24 },
  title: { fontSize: 20, fontWeight: '700', color: '#1c0d15', marginBottom: 8 },
  message: { fontSize: 15, lineHeight: 22, color: '#6b7280', textAlign: 'center', marginBottom: 24 },
  button: { backgroundColor: '#d60407', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 32 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});

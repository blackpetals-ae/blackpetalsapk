import React from 'react';
import { ActivityIndicator, Dimensions, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { PageSections } from '../components/page-sections';
import { useAppConfig } from '../lib/appConfigContext';
import { useLanguage } from '../lib/language';
import { usePullToRefresh } from '../lib/usePullToRefresh';

const PAD = (Dimensions.get('window').width / 375) * 16;

const colors = {
  primary: '#d60407',
  background: '#f8f6f7',
  text: '#1b0d15',
  textSecondary: '#6b6b6b',
};

// A page made in the App Studio, such as "Eid offers".
export default function CustomPageScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { config, ready } = useAppConfig();
  const refreshControl = usePullToRefresh();
  const page = config.pages.custom.find(p => p.id === id);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          style={styles.backButton}
          accessibilityLabel={t('Back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        >
          <MaterialIcons name="arrow-back-ios" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{page && t(page.title)}</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: PAD, paddingBottom: insets.bottom + 40 }}
      >
        {page ? (
          <PageSections sections={page.sections} gutter={PAD} />
        ) : ready ? (
          <Text style={styles.stateText}>{t('This page is no longer available.')}</Text>
        ) : (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PAD,
    paddingBottom: 12,
  },
  backButton: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '800', color: colors.text },
  stateText: { textAlign: 'center', color: colors.textSecondary, marginTop: 40 },
});

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import {
  getCollections,
  getCollectionGroups,
  type CollectionGroup,
  type ShopifyCollection,
} from '../lib/shopify';
import { CollectionCard } from '../components/collection-card';
import { collectionName } from '../lib/appConfig';
import { useAppConfig } from '../lib/appConfigContext';
import { gridOf } from '../lib/columns';
import { useLanguage } from '../lib/language';
import { usePullToRefresh } from '../lib/usePullToRefresh';

const { width } = Dimensions.get('window');
const GAP = 12;
const PAD = 16;

const colors = {
  primary: '#d60407',
  background: '#f8f6f7',
  text: '#1b0d15',
  textSecondary: '#6b6b6b',
};

const TITLES = {
  all: 'All Collections',
  occasions: 'Shop by Occasion',
  seasonal: 'Seasonal Collections',
} as const;

// One screen for three lists of Shopify collections:
//   type=all       every collection in the store
//   type=occasions grouped like the website's Occasions dropdown
//   type=seasonal  grouped like the website's Seasonal Collections dropdown
export default function CollectionsScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { type: rawType } = useLocalSearchParams<{ type?: string }>();
  const type = (rawType === 'occasions' || rawType === 'seasonal' ? rawType : 'all') as keyof typeof TITLES;

  const { config, refreshCount } = useAppConfig();
  const refreshControl = usePullToRefresh();
  const grid = gridOf(width - PAD * 2, config.collections.columns[type], GAP);
  const [groups, setGroups] = useState<CollectionGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // The list on screen stays there while it is refreshed.
  const shown = useRef('');
  useEffect(() => {
    let mounted = true;
    if (shown.current !== type) setLoading(true);
    setError(null);
    const load: Promise<CollectionGroup[]> =
      type === 'all'
        ? getCollections().then(all => [{ title: '', items: all.map(c => ({ ...c, name: collectionName(config, c) })) }])
        : getCollectionGroups(
            type === 'occasions' ? config.collections.occasionGroups : config.collections.seasonalGroups,
            config.collections.nameOverrides,
          );
    load
      .then(data => {
        if (!mounted) return;
        shown.current = type;
        setGroups(data);
      })
      .catch(err => mounted && setError(err.message ?? 'Failed to load collections'))
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [type, config, refreshCount]);

  const open = (c: ShopifyCollection) =>
    router.push({ pathname: '/category', params: { handle: c.handle, name: c.name } });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="dark-content" />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.backButton} accessibilityLabel={t('Back')} onPress={() => router.back()}>
          <MaterialIcons name="arrow-back-ios" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{t(TITLES[type])}</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: PAD, paddingBottom: insets.bottom + 40 }}
      >
        {loading && <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />}
        {!loading && error && <Text style={styles.stateText}>{t(error)}</Text>}
        {!loading && !error && groups.length === 0 && (
          <Text style={styles.stateText}>{t('No collections found')}</Text>
        )}

        {groups.map(group => (
          <View key={group.title || 'all'} style={styles.group}>
            {!!group.title && <Text style={styles.groupTitle}>{t(group.title)}</Text>}
            <View style={[styles.grid, { gap: grid.gap }]}>
              {group.items.map(c => (
                <CollectionCard
                  key={c.handle}
                  grid={grid}
                  name={t(c.name)}
                  image={c.image}
                  radius={16}
                  big={{ fontSize: 14, padding: 12 }}
                  onPress={() => open(c)}
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PAD,
    paddingBottom: 12,
    backgroundColor: colors.background,
  },
  backButton: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '800', color: colors.text },
  group: { marginBottom: 24 },
  groupTitle: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  stateText: { textAlign: 'center', color: colors.textSecondary, marginTop: 40 },
});

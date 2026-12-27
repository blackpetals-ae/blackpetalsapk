// The add-ons collections as a row of tabs. With a single collection there is nothing to pick, so nothing shows.
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import type { AddOnGroup } from '../lib/addons';
import { useLanguage } from '../lib/language';

export function AddOnTabs({
  groups,
  active,
  onPick,
  chosen = [],
}: {
  groups: AddOnGroup[];
  active?: string;
  onPick: (handle: string) => void;
  /** Ids of the add-ons already chosen, counted on each tab so choices in another tab aren't forgotten. */
  chosen?: string[];
}) {
  const { t } = useLanguage();
  if (groups.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row} contentContainerStyle={styles.content}>
      {groups.map(g => {
        const on = g.handle === active;
        const count = g.items.filter(a => chosen.includes(a.id)).length;
        return (
          <TouchableOpacity
            key={g.handle}
            style={[styles.tab, on && styles.tabOn]}
            onPress={() => onPick(g.handle)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.label, on && styles.labelOn]}>
              {t(g.name)}
              {count > 0 && ` (${count})`}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { marginBottom: 12, flexGrow: 0 },
  content: { gap: 8 },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e5e5e5',
    backgroundColor: '#FFFFFF',
  },
  tabOn: { backgroundColor: '#d60407', borderColor: '#d60407' },
  label: { fontSize: 13, fontWeight: '600', color: '#1b0d15' },
  labelOn: { color: '#FFFFFF' },
});

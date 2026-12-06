import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { APP_VERSION, CHANGELOG } from '../lib/changelog';

export default function UpdateLog() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: '#fafafa' }}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 8 }}>
          <MaterialIcons name="arrow-back" size={24} color="#1c0d15" />
        </TouchableOpacity>
        <Text style={styles.title}>Update log</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
        {CHANGELOG.map(c => (
          <View key={c.version} style={styles.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={styles.ver}>
                v{c.version}
                {c.version === APP_VERSION ? '  · current' : ''}
              </Text>
              <Text style={styles.date}>{c.date}</Text>
            </View>
            {c.notes.map((n, i) => (
              <Text key={i} style={styles.note}>
                • {n}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 8 },
  title: { fontSize: 20, fontWeight: '700', color: '#1c0d15' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(236,72,153,0.1)' },
  ver: { fontSize: 16, fontWeight: '700', color: '#d60407' },
  date: { color: '#6b7280', fontSize: 12 },
  note: { color: '#1c0d15', marginTop: 6, lineHeight: 20 },
});

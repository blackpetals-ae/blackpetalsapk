// One collection in a grid: its picture with the name on it, or under it when the tiles are small.

import React from 'react';
import { ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { cornerOf, fitName, type Grid } from '../lib/columns';

type Props = {
  grid: Grid;
  name: string;
  /** Left out when the name is under the picture. */
  subtitle?: string;
  image?: string;
  radius: number;
  /** Text size and inner space with 2 columns. */
  big: { fontSize: number; padding: number };
  /** Color of a name under the picture. */
  textColor?: string;
  scale?: (size: number) => number;
  onPress: () => void;
};

export function CollectionCard({ grid, name, subtitle, image, radius, big, textColor, scale, onPress }: Props) {
  const { width, columns, nameBelow, nameReach } = grid;
  const borderRadius = cornerOf(radius, width);
  const padding = columns === 2 ? big.padding : big.padding / 2;
  const room = nameBelow ? width + nameReach * 2 : width - padding * 2;
  const { fontSize, numberOfLines } =
    columns === 2 ? { fontSize: big.fontSize, numberOfLines: 3 } : fitName(name, room, columns, nameBelow ? 2 : 3, scale);
  const picture = image ? { uri: image } : undefined;

  return (
    <TouchableOpacity style={{ width }} activeOpacity={0.9} accessibilityLabel={name} onPress={onPress}>
      <View style={[styles.picture, { borderRadius }]}>
        <ImageBackground source={picture} style={styles.fill} imageStyle={{ borderRadius }}>
          {!nameBelow && (
            <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={[styles.shade, { padding }]}>
              <Text style={[styles.nameOn, { fontSize }]} numberOfLines={numberOfLines}>{name}</Text>
              {!!subtitle && <Text style={[styles.subtitle, { fontSize: fontSize * 0.55 + (columns === 2 ? 0 : 1) }]} numberOfLines={1}>{subtitle}</Text>}
            </LinearGradient>
          )}
        </ImageBackground>
      </View>
      {nameBelow && (
        <View style={{ marginHorizontal: -nameReach }}>
          <Text style={[styles.nameUnder, { fontSize }, !!textColor && { color: textColor }]} numberOfLines={numberOfLines}>{name}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  picture: { aspectRatio: 4 / 5, overflow: 'hidden', backgroundColor: '#f1e4e8' },
  fill: { flex: 1 },
  shade: { flex: 1, justifyContent: 'flex-end' },
  nameOn: { color: '#FFFFFF', fontWeight: '700' },
  subtitle: { color: 'rgba(255, 255, 255, 0.7)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  nameUnder: { color: '#1c0d15', fontWeight: '600', textAlign: 'center', marginTop: 5 },
});

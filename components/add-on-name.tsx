import { Text, type TextStyle } from 'react-native';
import type { addOnsOf } from '../lib/columns';

/** An add-on's name, small enough for its card. */
export default function AddOnName({ name, fit, style }: { name: string; fit: ReturnType<typeof addOnsOf>['fitName']; style: TextStyle }) {
  const { fontSize, numberOfLines } = fit(name);
  return <Text style={[style, { fontSize }]} numberOfLines={numberOfLines}>{name}</Text>;
}

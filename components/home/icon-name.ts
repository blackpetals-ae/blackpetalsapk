import { MaterialIcons } from '@expo/vector-icons';

type IconName = keyof typeof MaterialIcons.glyphMap;

/** An icon name set in the App Studio, or a flower when this app doesn't have it. */
export const iconName = (name: string): IconName =>
  name in MaterialIcons.glyphMap ? (name as IconName) : 'local-florist';

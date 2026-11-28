import type { LucideIcon } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { useTheme } from '../../theme/useTheme';
import { haptics } from './haptics';

interface Props {
  icon: LucideIcon;
  label: string;
  bottom: number;
  onPress: () => void;
}

export function Fab({ icon: Icon, label, bottom, onPress }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-14 w-14 items-center justify-center rounded-full bg-ink active:opacity-70"
      style={{ position: 'absolute', right: 20, bottom, elevation: 8 }}
      onPress={() => {
        haptics.press();
        onPress();
      }}
    >
      <Icon size={26} color={colors.textInverse} strokeWidth={2.4} />
    </Pressable>
  );
}

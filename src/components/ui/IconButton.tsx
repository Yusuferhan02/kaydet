import type { LucideIcon } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { useTheme } from '../../theme/useTheme';

interface Props {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}

export function IconButton({ icon: Icon, label, onPress }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-11 w-11 items-center justify-center rounded-full border border-line bg-card active:opacity-60"
      onPress={onPress}
    >
      <Icon size={20} color={colors.text} strokeWidth={2} />
    </Pressable>
  );
}

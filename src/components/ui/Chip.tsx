import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '../../theme/useTheme';
import { haptics } from './haptics';

interface Props {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: LucideIcon;
  iconColor?: string;
  leading?: (color: string) => ReactNode;
}

export function Chip({ label, selected, onPress, icon: Icon, iconColor, leading }: Props) {
  const { colors } = useTheme();
  const color = selected ? colors.textInverse : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      hitSlop={{ top: 4, bottom: 4 }}
      className="h-10 flex-row items-center gap-2 rounded-full border px-3.5 active:opacity-70"
      style={{
        backgroundColor: selected ? colors.text : colors.surface,
        borderColor: selected ? colors.text : colors.border,
      }}
      onPress={() => {
        haptics.selection();
        onPress();
      }}
    >
      {Icon ? <Icon size={15} color={selected ? color : (iconColor ?? color)} strokeWidth={2.2} /> : null}
      {leading ? leading(color) : null}
      <Text className="text-sm font-semibold" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}

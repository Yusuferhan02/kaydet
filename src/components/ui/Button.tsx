import type { LucideIcon } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '../../theme/useTheme';

interface Props {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  grow?: boolean;
}

export function Button({ label, onPress, icon: Icon, variant = 'secondary', disabled, grow }: Props) {
  const { colors } = useTheme();
  const isPrimary = variant === 'primary';
  const color = isPrimary
    ? colors.textInverse
    : variant === 'danger'
      ? colors.danger
      : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      className="h-12 flex-row items-center justify-center gap-2 rounded-2xl border px-4 active:opacity-70"
      style={{
        flexGrow: grow ? 1 : 0,
        flexBasis: grow ? 0 : 'auto',
        backgroundColor: isPrimary ? colors.text : colors.surface,
        borderColor: isPrimary ? colors.text : colors.border,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {Icon ? <Icon size={18} color={color} strokeWidth={2.2} /> : null}
      <Text numberOfLines={1} className="text-[15px] font-semibold" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}

import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '../../theme/useTheme';

interface Props {
  icon: LucideIcon;
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void;
}

export function EmptyState({ icon: Icon, title, message, actionLabel, onAction }: Props) {
  const { colors } = useTheme();
  return (
    <View className="items-center px-10 pb-16 pt-20">
      <View className="h-20 w-20 items-center justify-center rounded-[28px] border border-line bg-card">
        <Icon size={34} color={colors.text} strokeWidth={1.5} />
      </View>
      <Text className="mt-5 text-center text-xl font-bold text-ink">{title}</Text>
      <Text className="mt-2 text-center text-[15px] leading-6 text-muted">{message}</Text>
      <Pressable
        accessibilityRole="button"
        className="mt-6 h-12 justify-center rounded-full bg-ink px-6 active:opacity-70"
        onPress={onAction}
      >
        <Text className="text-[15px] font-semibold text-inverse">{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

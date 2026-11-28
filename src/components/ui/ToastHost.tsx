import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';
import { useToastStore } from '../../store/toastStore';
import { useTheme } from '../../theme/useTheme';

const VISIBLE_MS = 3_000;

export function ToastHost() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToastStore((state) => state.toast);
  const dismiss = useToastStore((state) => state.dismiss);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => dismiss(toast.id), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast, dismiss]);

  if (!toast) {
    return null;
  }
  const dot =
    toast.tone === 'error' ? colors.danger : toast.tone === 'success' ? colors.accent.place : colors.textMuted;

  return (
    <Animated.View
      key={toast.id}
      entering={FadeInDown.springify().damping(22)}
      exiting={FadeOutDown.duration(150)}
      pointerEvents="none"
      style={{ position: 'absolute', left: 24, right: 24, bottom: insets.bottom + 88, alignItems: 'center' }}
    >
      <View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        className="flex-row items-center gap-2.5 rounded-full border border-line bg-surface px-4 py-3"
        style={{ elevation: 10 }}
      >
        <View className="h-2 w-2 rounded-full" style={{ backgroundColor: dot }} />
        <Text className="shrink text-sm font-medium text-ink">{toast.message}</Text>
      </View>
    </Animated.View>
  );
}

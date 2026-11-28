import { ClipboardPaste, X } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import Animated, { FadeOutDown, SlideInDown } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { useTheme } from '../../theme/useTheme';
import type { ParsedLink } from '../../utils/url';
import { PlatformIcon } from './PlatformIcon';

interface Props {
  link: ParsedLink;
  isSaving: boolean;
  bottomOffset: number;
  onSave: () => void;
  onDismiss: () => void;
}

export function ClipboardPill({ link, isSaving, bottomOffset, onSave, onDismiss }: Props) {
  const { colors } = useTheme();
  const shortUrl = link.normalizedUrl.replace(/^https:\/\//, '');

  return (
    <Animated.View
      entering={SlideInDown.springify().damping(20).stiffness(180)}
      exiting={FadeOutDown.duration(160)}
      style={{ position: 'absolute', left: 16, right: 16, bottom: bottomOffset }}
    >
      <View
        className="flex-row items-center rounded-full border border-line bg-surface py-1.5 pl-4 pr-1.5"
        style={{ elevation: 12, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } }}
      >
        <PlatformIcon platform={link.platform} size={20} color={colors.text} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Panodaki bağlantıyı kaydet: ${shortUrl}`}
          disabled={isSaving}
          className="ml-3 flex-1 flex-row items-center active:opacity-70"
          onPress={onSave}
        >
          <View className="flex-1">
            <Text className="text-sm font-semibold text-ink">Panodaki bağlantıyı kaydet</Text>
            <Text numberOfLines={1} className="text-xs text-muted">
              {shortUrl}
            </Text>
          </View>
          <View
            className="ml-2 h-11 w-11 items-center justify-center rounded-full bg-ink"
            style={{ opacity: isSaving ? 0.5 : 1 }}
          >
            <ClipboardPaste size={19} color={colors.textInverse} strokeWidth={2.2} />
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Öneriyi kapat"
          className="h-11 w-9 items-center justify-center active:opacity-60"
          onPress={onDismiss}
        >
          <X size={18} color={colors.textMuted} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

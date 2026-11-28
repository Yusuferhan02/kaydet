import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui/Text';
import { CATEGORY_META, withAlpha } from '../../theme/categories';
import { useTheme } from '../../theme/useTheme';
import type { BookmarkListItem } from '../../types/bookmark';
import { actionSummary } from '../cards/cardSummary';
import { PLATFORM_LABELS, PlatformIcon } from '../ui/PlatformIcon';

const DECIDE_RATIO = 0.28;

interface Props {
  item: BookmarkListItem;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  children?: ReactNode;
}

function Stamp({ label, color }: { label: string; color: string }) {
  return (
    <View className="rounded-xl border-2 px-3 py-1.5" style={{ borderColor: color }}>
      <Text className="text-base font-extrabold" style={{ color }}>
        {label}
      </Text>
    </View>
  );
}

export function SwipeCard({ item, onSwipeLeft, onSwipeRight, children }: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [imageFailed, setImageFailed] = useState(false);
  const translateX = useSharedValue(0);
  const accent = colors.accent[item.category];
  const CategoryIcon = CATEGORY_META[item.category].icon;

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-18, 18],
    onUpdate: (event) => {
      'worklet';
      translateX.set(event.translationX);
    },
    onDeactivate: (event) => {
      'worklet';
      const threshold = width * DECIDE_RATIO;
      if (!event.canceled && Math.abs(event.translationX) > threshold) {
        const isRight = event.translationX > 0;
        translateX.set(
          withTiming((isRight ? 1 : -1) * width * 1.3, { duration: 180 }, () => {
            scheduleOnRN(isRight ? onSwipeRight : onSwipeLeft);
          }),
        );
      } else {
        translateX.set(withSpring(0, { damping: 20, stiffness: 220 }));
      }
    },
  });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }, { rotate: `${translateX.get() / 28}deg` }],
  }));
  const keepStyle = useAnimatedStyle(() => ({
    opacity: Math.min(Math.max(translateX.get() / (width * DECIDE_RATIO), 0), 1),
  }));
  const archiveStyle = useAnimatedStyle(() => ({
    opacity: Math.min(Math.max(-translateX.get() / (width * DECIDE_RATIO), 0), 1),
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flex: 1 }, cardStyle]}>
        <View className="flex-1 overflow-hidden rounded-[28px] border border-line bg-card">
          <View className="flex-1" style={{ backgroundColor: withAlpha(accent, 0.14) }}>
            {item.imageUrl && !imageFailed ? (
              <Image
                source={{ uri: item.imageUrl }}
                contentFit="cover"
                transition={150}
                onError={() => setImageFailed(true)}
                style={{ width: '100%', height: '100%' }}
              />
            ) : (
              <View className="flex-1 items-center justify-center">
                <CategoryIcon size={72} color={accent} strokeWidth={1.3} />
              </View>
            )}
          </View>
          <View className="gap-2 p-5">
            <View className="flex-row items-center gap-2">
              <PlatformIcon platform={item.platform} size={15} color={colors.textMuted} />
              <Text numberOfLines={1} className="flex-1 text-[13px] text-muted">
                {PLATFORM_LABELS[item.platform]} · {CATEGORY_META[item.category].label}
              </Text>
            </View>
            <Text numberOfLines={3} className="text-xl font-bold leading-7 text-ink">
              {item.title}
            </Text>
            <Text numberOfLines={1} className="text-sm font-medium" style={{ color: accent }}>
              {actionSummary(item)}
            </Text>
            {children}
          </View>
        </View>

        <Animated.View style={[{ position: 'absolute', left: 20, top: 20 }, keepStyle]} pointerEvents="none">
          <View className="rounded-xl bg-card">
            <Stamp label="SAKLA" color={colors.accent.place} />
          </View>
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', right: 20, top: 20 }, archiveStyle]} pointerEvents="none">
          <View className="rounded-xl bg-card">
            <Stamp label="ARŞİVLE" color={colors.accent.recipe} />
          </View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

import { Image } from 'expo-image';
import { CircleCheck, CloudOff, Pin } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { CATEGORY_META, withAlpha } from '../../theme/categories';
import { useTheme } from '../../theme/useTheme';
import type { BookmarkListItem, PlatformId } from '../../types/bookmark';
import type { ViewMode } from '../../types/settings';
import { haptics } from '../ui/haptics';
import { PLATFORM_LABELS, PlatformIcon } from '../ui/PlatformIcon';
import { actionSummary } from './cardSummary';

const COVER_RATIOS: Readonly<Record<PlatformId, number>> = {
  tiktok: 3 / 4,
  instagram: 4 / 5,
  youtube: 16 / 10,
  vimeo: 16 / 10,
  x: 1,
  reddit: 5 / 4,
  web: 4 / 3,
};
const PLACEHOLDER_RATIO = 4 / 3;

interface Props {
  item: BookmarkListItem;
  layout: ViewMode;
  onPress: (item: BookmarkListItem) => void;
  onLongPress?: (item: BookmarkListItem) => void;
}

export function BookmarkCard({ item, layout, onPress, onLongPress }: Props) {
  const { colors } = useTheme();
  // hücreler geri dönüştürüldüğü için bool değil adres tutuyoruz
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const accent = colors.accent[item.category];
  const CategoryIcon = CATEGORY_META[item.category].icon;
  const imageUrl = item.imageUrl && item.imageUrl !== failedImage ? item.imageUrl : null;
  const summary = actionSummary(item);
  const isList = layout === 'list';
  const isDone = item.completedAt !== null;
  const isUnreviewed = item.viewedAt === null && !isDone;

  const cover = (
    <View
      className="overflow-hidden"
      style={[
        isList
          ? { width: 76, height: 76, borderRadius: 14 }
          : { width: '100%', aspectRatio: imageUrl ? COVER_RATIOS[item.platform] : PLACEHOLDER_RATIO },
        { backgroundColor: withAlpha(accent, 0.14) },
      ]}
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          recyclingKey={item.id}
          contentFit="cover"
          transition={180}
          style={{ width: '100%', height: '100%' }}
          onError={() => setFailedImage(imageUrl)}
        />
      ) : (
        <View className="flex-1 items-center justify-center">
          <CategoryIcon size={isList ? 26 : 34} color={accent} strokeWidth={1.6} />
        </View>
      )}
    </View>
  );

  const badge = (
    <View
      className="h-7 w-7 items-center justify-center rounded-full border"
      style={{ backgroundColor: colors.glass, borderColor: colors.glassBorder }}
    >
      <PlatformIcon platform={item.platform} size={14} color={colors.glassText} />
    </View>
  );

  const text = (
    <View className={isList ? 'flex-1 justify-center' : 'px-3 pb-3 pt-2.5'}>
      <Text numberOfLines={2} className="text-[15px] font-semibold leading-5 text-ink">
        {item.title}
      </Text>
      <View className="mt-1.5 flex-row items-center gap-1.5">
        {isDone ? (
          <CircleCheck size={13} color={accent} strokeWidth={2.4} />
        ) : (
          <CategoryIcon size={13} color={accent} strokeWidth={2.4} />
        )}
        <Text numberOfLines={1} className="flex-1 text-xs font-medium" style={{ color: accent }}>
          {summary}
        </Text>
        {item.metadataStatus === 'pending_sync' ? (
          <CloudOff size={13} color={colors.textMuted} />
        ) : null}
        {isList && item.isPinned ? <Pin size={13} color={colors.textMuted} /> : null}
        {isUnreviewed ? <View className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} /> : null}
      </View>
    </View>
  );

  return (
    <Animated.View style={pressStyle}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title}. ${PLATFORM_LABELS[item.platform]}. ${summary}${item.isPinned ? '. Sabitlenmiş' : ''}`}
        accessibilityHint={onLongPress ? 'Ayrıntıları açar. Seçenekler için basılı tutun.' : 'Ayrıntıları açar.'}
        accessibilityActions={onLongPress ? [{ name: 'longpress', label: 'Seçenekler' }] : []}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'longpress') {
            onLongPress?.(item);
          }
        }}
        delayLongPress={320}
        onPressIn={() => scale.set(withSpring(0.97, { damping: 18, stiffness: 320 }))}
        onPressOut={() => scale.set(withSpring(1, { damping: 18, stiffness: 320 }))}
        onPress={() => onPress(item)}
        onLongPress={
          onLongPress
            ? () => {
                haptics.press();
                onLongPress(item);
              }
            : undefined
        }
        className={`overflow-hidden rounded-[18px] border border-line bg-card ${isList ? 'flex-row items-center gap-3 p-2.5' : ''}`}
      >
        {cover}
        {text}
        {isList ? (
          <View className="self-start">{badge}</View>
        ) : (
          <>
            <View className="absolute right-2 top-2">{badge}</View>
            {item.isPinned ? (
              <View
                className="absolute left-2 top-2 h-7 w-7 items-center justify-center rounded-full border"
                style={{ backgroundColor: colors.glass, borderColor: colors.glassBorder }}
              >
                <Pin size={13} color={colors.glassText} strokeWidth={2.4} />
              </View>
            ) : null}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

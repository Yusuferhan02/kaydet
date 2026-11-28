import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { chipCount, visibleChips, type ChipId } from '../../store/chips';
import { useTheme } from '../../theme/useTheme';
import type { BookmarkStats } from '../../types/query';
import { haptics } from './haptics';

interface Props {
  selected: ChipId;
  stats: BookmarkStats;
  onSelect: (id: ChipId) => void;
}

export function CategoryChips({ selected, stats, onSelect }: Props) {
  const { colors } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
    >
      {visibleChips(stats.byCategory, selected).map((chip) => {
        const isSelected = chip.id === selected;
        const count = chipCount(chip.id, stats);
        const dot =
          chip.id === 'all' || chip.id === 'unreviewed' ? null : colors.accent[chip.id];
        return (
          <Pressable
            key={chip.id}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${chip.label}, ${count} kayıt`}
            hitSlop={{ top: 4, bottom: 4 }}
            className="h-10 flex-row items-center gap-2 rounded-full border px-4 active:opacity-70"
            style={{
              backgroundColor: isSelected ? colors.text : colors.surface,
              borderColor: isSelected ? colors.text : colors.border,
            }}
            onPress={() => {
              if (!isSelected) {
                haptics.selection();
                onSelect(chip.id);
              }
            }}
          >
            {dot && !isSelected ? (
              <View className="h-2 w-2 rounded-full" style={{ backgroundColor: dot }} />
            ) : null}
            <Text
              className="text-sm font-semibold"
              style={{ color: isSelected ? colors.textInverse : colors.text }}
            >
              {chip.label}
            </Text>
            {count > 0 ? (
              <Text
                className="text-xs font-medium"
                style={{ color: isSelected ? colors.textInverse : colors.textMuted }}
              >
                {count}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

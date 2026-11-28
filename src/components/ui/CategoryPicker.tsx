import { View } from 'react-native';

import { CATEGORY_META } from '../../theme/categories';
import { useTheme } from '../../theme/useTheme';
import { CATEGORY_IDS, type CategoryId } from '../../types/bookmark';
import { Chip } from './Chip';

interface Props {
  selected: CategoryId | null;
  onSelect: (category: CategoryId) => void;
}

export function CategoryPicker({ selected, onSelect }: Props) {
  const { colors } = useTheme();
  return (
    <View className="flex-row flex-wrap gap-2">
      {CATEGORY_IDS.map((id) => (
        <Chip
          key={id}
          label={CATEGORY_META[id].label}
          icon={CATEGORY_META[id].icon}
          iconColor={colors.accent[id]}
          selected={selected === id}
          onPress={() => onSelect(id)}
        />
      ))}
    </View>
  );
}

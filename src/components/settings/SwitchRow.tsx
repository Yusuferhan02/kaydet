import { Switch, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '../../theme/useTheme';
import { haptics } from '../ui/haptics';

interface Props {
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

export function SwitchRow({ label, description, value, onChange }: Props) {
  const { colors } = useTheme();
  return (
    <View className="min-h-12 flex-row items-center gap-3">
      <View className="flex-1">
        <Text className="text-[15px] font-semibold text-ink">{label}</Text>
        {description ? <Text className="mt-0.5 text-xs leading-4 text-muted">{description}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={(next) => {
          haptics.selection();
          onChange(next);
        }}
        trackColor={{ false: colors.surface, true: colors.accent.place }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

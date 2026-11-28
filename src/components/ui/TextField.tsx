import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { Platform, TextInput, View, type TextInputProps } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '../../theme/useTheme';

interface Props extends TextInputProps {
  label?: string;
  inSheet?: boolean;
}

// Harf aralığı verince Android "fi"yi birleştirmiyor. Input'ta metne
// karakter ekleyemeyiz, veri bozulur.
const NO_LIGATURE = Platform.OS === 'android' ? { letterSpacing: 0.6 } : null;

export function TextField({ label, inSheet = false, multiline, style, ...props }: Props) {
  const { colors } = useTheme();
  const Input = inSheet ? BottomSheetTextInput : TextInput;

  return (
    <View className="gap-1.5">
      {label ? <Text className="px-1 text-xs font-semibold text-muted">{label}</Text> : null}
      <Input
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent.watch_read}
        multiline={multiline}
        style={[
          {
            minHeight: multiline ? 88 : 48,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
            color: colors.text,
            fontSize: 15,
            paddingHorizontal: 14,
            paddingVertical: 12,
            textAlignVertical: multiline ? 'top' : 'center',
          },
          NO_LIGATURE,
          style,
        ]}
        {...props}
      />
    </View>
  );
}

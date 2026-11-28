import type { ErrorBoundaryProps } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View className="flex-1 items-center justify-center bg-[#0A0A0C] px-8">
      <Text className="text-center text-lg font-semibold text-[#F5F5F7]">Bir şeyler ters gitti</Text>
      <Text numberOfLines={4} className="mt-2 text-center text-sm text-[#9A9AA6]">
        {error.message}
      </Text>
      <Pressable
        accessibilityRole="button"
        className="mt-6 rounded-full bg-[#F5F5F7] px-6 py-3"
        onPress={() => void retry()}
      >
        <Text className="font-semibold text-[#0A0A0C]">Tekrar dene</Text>
      </Pressable>
    </View>
  );
}

import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';

interface Props {
  title: string;
  aside?: string | null;
  children: ReactNode;
}

export function Section({ title, aside, children }: Props) {
  return (
    <View className="gap-3 rounded-[22px] border border-line bg-card p-4">
      <View className="flex-row items-center justify-between gap-3">
        <Text accessibilityRole="header" className="shrink text-base font-bold text-ink">
          {title}
        </Text>
        {aside ? <Text className="text-xs font-semibold text-muted">{aside}</Text> : null}
      </View>
      {children}
    </View>
  );
}

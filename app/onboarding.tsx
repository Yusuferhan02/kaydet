import { router } from 'expo-router';
import { Bookmark, ListChecks, Share2, Smartphone, Sparkles, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApp } from '@/components/AppProvider';
import { attempt } from '@/components/attempt';
import { Button } from '@/components/ui/Button';
import { haptics } from '@/components/ui/haptics';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/useTheme';

const POINTS: ReadonlyArray<{ icon: LucideIcon; title: string; message: string }> = [
  {
    icon: Share2,
    title: 'Paylaş menüsünden ekle',
    message: 'Instagram, YouTube ya da tarayıcıda Paylaş’a basıp Kaydet’i seç.',
  },
  {
    icon: ListChecks,
    title: 'Tarif ve mekân',
    message: 'Tarifte alışveriş listesi, mekânda yol tarifi çıkar.',
  },
  {
    icon: Smartphone,
    title: 'Veriler telefonda',
    message: 'Üyelik yok. İstersen yedek dosyası alabilirsin.',
  },
];

export default function OnboardingScreen() {
  const { store } = useApp();
  const { colors } = useTheme();
  const [isBusy, setBusy] = useState(false);

  const finish = (withSamples: boolean) => {
    setBusy(true);
    attempt(async () => {
      try {
        if (withSamples) {
          await store.getState().addSamples();
          haptics.success();
        }
        await store.getState().updateSetting('onboardingCompleted', true);
        router.replace('/');
      } finally {
        setBusy(false);
      }
    }, 'Başlatılamadı.');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 28 }}>
        <View className="items-center gap-4">
          <View className="h-20 w-20 items-center justify-center rounded-[28px] bg-ink">
            <Bookmark size={36} color={colors.textInverse} strokeWidth={2} />
          </View>
          <Text accessibilityRole="header" className="text-center text-3xl font-extrabold text-ink">
            Kaydet’e hoş geldin
          </Text>
        </View>
        <View className="gap-3">
          {POINTS.map(({ icon: Icon, title, message }, index) => (
            <Animated.View key={title} entering={FadeInDown.delay(index * 90).springify().damping(20)}>
              <View className="flex-row gap-4 rounded-[22px] border border-line bg-card p-4">
                <Icon size={22} color={colors.text} strokeWidth={2} />
                <View className="flex-1">
                  <Text className="text-base font-bold text-ink">{title}</Text>
                  <Text className="mt-1 text-sm leading-5 text-muted">{message}</Text>
                </View>
              </View>
            </Animated.View>
          ))}
        </View>
      </ScrollView>
      <View className="gap-2 px-6 pb-4">
        <Button
          variant="primary"
          label="Örnek İçerik Ekle"
          icon={Sparkles}
          disabled={isBusy}
          onPress={() => finish(true)}
        />
        <Button label="Boş arşivle başla" disabled={isBusy} onPress={() => finish(false)} />
      </View>
    </SafeAreaView>
  );
}

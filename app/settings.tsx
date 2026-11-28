import Constants from 'expo-constants';
import { ArrowLeft, Moon, Sun, SunMoon } from 'lucide-react-native';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp, useLibrary } from '@/components/AppProvider';
import { attempt } from '@/components/attempt';
import { Section } from '@/components/detail/Section';
import { goBack } from '@/components/goBack';
import { AiSettings } from '@/components/settings/AiSettings';
import { DataSection } from '@/components/settings/DataSection';
import { StatisticsSection } from '@/components/settings/StatisticsSection';
import { SwitchRow } from '@/components/settings/SwitchRow';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/useTheme';
import type { AppSettings } from '@/types/settings';

const THEMES = [
  { id: 'system', label: 'Sistem', icon: SunMoon },
  { id: 'dark', label: 'Koyu', icon: Moon },
  { id: 'light', label: 'Açık', icon: Sun },
] as const;

const VIEWS = [
  { id: 'masonry', label: 'Izgara' },
  { id: 'list', label: 'Kompakt liste' },
] as const;

export default function SettingsScreen() {
  const { store } = useApp();
  const settings = useLibrary((state) => state.settings);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) =>
    attempt(() => store.getState().updateSetting(key, value), 'Ayar kaydedilemedi.');

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View className="flex-row items-center gap-3 px-4 pb-3 pt-1">
        <IconButton icon={ArrowLeft} label="Geri" onPress={goBack} />
        <Text accessibilityRole="header" className="text-xl font-extrabold text-ink">
          Ayarlar
        </Text>
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14, paddingBottom: insets.bottom + 40 }}
        >
          <Section title="Görünüm">
            <View className="flex-row flex-wrap gap-2">
              {THEMES.map((theme) => (
                <Chip
                  key={theme.id}
                  label={theme.label}
                  icon={theme.icon}
                  selected={settings.themePreference === theme.id}
                  onPress={() => update('themePreference', theme.id)}
                />
              ))}
            </View>
            <View className="flex-row flex-wrap gap-2">
              {VIEWS.map((view) => (
                <Chip
                  key={view.id}
                  label={view.label}
                  selected={settings.viewMode === view.id}
                  onPress={() => update('viewMode', view.id)}
                />
              ))}
            </View>
          </Section>

          <Section title="Yakalama">
            <SwitchRow
              label="Panodaki bağlantıyı öner"
              description="Uygulama açılınca panoya bakılır. Dokunmadan hiçbir şey kaydedilmez."
              value={settings.clipboardDetectionEnabled}
              onChange={(value) => update('clipboardDetectionEnabled', value)}
            />
          </Section>

          <StatisticsSection />
          <DataSection />
          <AiSettings />

          <Text className="px-2 text-center text-xs leading-5 text-muted">
            Kaydet {Constants.expoConfig?.version ?? ''} · Hesap ve sunucu yok.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

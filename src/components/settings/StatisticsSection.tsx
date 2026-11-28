import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useRepositories } from '../../db/DatabaseProvider';
import { CATEGORY_META } from '../../theme/categories';
import { useTheme } from '../../theme/useTheme';
import { CATEGORY_IDS, PLATFORM_IDS } from '../../types/bookmark';
import { useLibrary } from '../AppProvider';
import { Section } from '../detail/Section';
import { PLATFORM_LABELS } from '../ui/PlatformIcon';

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      className="min-w-[30%] flex-1 rounded-2xl bg-surface p-3"
    >
      <Text className="text-2xl font-extrabold text-ink">{value}</Text>
      <Text className="mt-0.5 text-xs text-muted">{label}</Text>
    </View>
  );
}

export function StatisticsSection() {
  const { reminders } = useRepositories();
  const { colors } = useTheme();
  const stats = useLibrary((state) => state.stats);
  const [upcoming, setUpcoming] = useState(0);

  useEffect(() => {
    let active = true;
    reminders.listUpcoming().then(
      (list) => {
        if (active) {
          setUpcoming(list.length);
        }
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [reminders, stats]);

  if (!stats) {
    return null;
  }
  const largest = Math.max(1, ...CATEGORY_IDS.map((id) => stats.byCategory[id]));
  const platforms = PLATFORM_IDS.filter((id) => stats.byPlatform[id] > 0);

  return (
    <Section title="İstatistikler">
      <View className="flex-row flex-wrap gap-2">
        <Figure label="Toplam" value={stats.total} />
        <Figure label="İncelenmemiş" value={stats.unreviewed} />
        <Figure label="Tamamlanan" value={stats.completed} />
        <Figure label="Arşivde" value={stats.archived} />
        <Figure label="Eşitleme bekleyen" value={stats.pendingSync} />
        <Figure label="Hatırlatma" value={upcoming} />
      </View>

      {CATEGORY_IDS.map((id) => (
        <View
          key={id}
          accessible
          accessibilityLabel={`${CATEGORY_META[id].label}: ${stats.byCategory[id]} kayıt`}
          className="gap-1"
        >
          <View className="flex-row justify-between">
            <Text className="text-[13px] text-ink">{CATEGORY_META[id].label}</Text>
            <Text className="text-[13px] font-semibold text-muted">{stats.byCategory[id]}</Text>
          </View>
          <View className="h-1.5 overflow-hidden rounded-full bg-surface">
            <View
              className="h-full rounded-full"
              style={{
                width: `${(stats.byCategory[id] / largest) * 100}%`,
                backgroundColor: colors.accent[id],
              }}
            />
          </View>
        </View>
      ))}

      {platforms.length > 0 ? (
        <Text className="text-xs leading-5 text-muted">
          {platforms.map((id) => `${PLATFORM_LABELS[id]} ${stats.byPlatform[id]}`).join(' · ')}
        </Text>
      ) : null}
    </Section>
  );
}

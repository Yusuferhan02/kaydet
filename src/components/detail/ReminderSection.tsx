import { Bell, BellOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import {
  reminderMessage,
  reminderPresets,
  type ReminderPreset,
} from '../../services/reminders/reminderPlan';
import { showToast } from '../../store/toastStore';
import type { BookmarkWithRelations } from '../../types/bookmark';
import type { Reminder } from '../../types/reminder';
import { formatDateTime } from '../../utils/date';
import { useApp, useLibrary } from '../AppProvider';
import { attempt } from '../attempt';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { haptics } from '../ui/haptics';
import { Section } from './Section';

export function ReminderSection({ bookmark }: { bookmark: BookmarkWithRelations }) {
  const { services } = useApp();
  const revision = useLibrary((state) => state.items);
  const [reminder, setReminder] = useState<Reminder | null>(null);
  const [presets, setPresets] = useState<ReminderPreset[] | null>(null);
  const [isDenied, setDenied] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    services.reminders.upcoming(bookmark.id).then(
      (next) => {
        if (active) {
          setReminder(next);
        }
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [services, bookmark.id, revision, version]);

  const schedule = (preset: ReminderPreset) => {
    setPresets(null);
    attempt(async () => {
      const outcome = await services.reminders.set(
        bookmark,
        reminderMessage(bookmark.category, bookmark.platform, preset.id),
        preset.date.getTime(),
      );
      setDenied(outcome.kind === 'denied');
      if (outcome.kind === 'scheduled') {
        haptics.success();
        showToast('Hatırlatma kuruldu.', 'success');
      } else if (outcome.kind === 'past') {
        showToast('Bu zaman geçti; başka bir seçenek dene.', 'error');
      }
      setVersion((value) => value + 1);
    }, 'Hatırlatma kurulamadı.');
  };

  const cancel = () => {
    attempt(async () => {
      await services.reminders.clear(bookmark.id);
      setVersion((value) => value + 1);
      showToast('Hatırlatma iptal edildi.');
    }, 'Hatırlatma iptal edilemedi.');
  };

  return (
    <Section title="Hatırlatma">
      {reminder ? (
        <Text className="text-sm leading-5 text-ink">
          {formatDateTime(reminder.scheduledAt)} · {reminder.message}
        </Text>
      ) : null}

      {presets ? (
        <View className="flex-row flex-wrap gap-2">
          {presets.map((preset) => (
            <Chip key={preset.id} label={preset.label} selected={false} onPress={() => schedule(preset)} />
          ))}
        </View>
      ) : (
        <View className="flex-row gap-2">
          <Button
            grow
            icon={Bell}
            label={reminder ? 'Zamanı değiştir' : 'Hatırlat'}
            onPress={() => setPresets(reminderPresets(new Date()))}
          />
          {reminder ? <Button grow icon={BellOff} label="İptal et" onPress={cancel} /> : null}
        </View>
      )}

      {isDenied ? (
        <View className="gap-2">
          <Text accessibilityLiveRegion="polite" className="text-xs leading-5 text-danger">
            Bildirim izni kapalı. Hatırlatma için sistem ayarlarından izin ver.
          </Text>
          <Button
            label="Sistem ayarlarını aç"
            onPress={() => attempt(() => Linking.openSettings(), 'Ayarlar açılamadı.')}
          />
        </View>
      ) : null}
    </Section>
  );
}

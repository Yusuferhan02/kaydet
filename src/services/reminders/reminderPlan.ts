import type { CategoryId, PlatformId } from '../../types/bookmark';
import { completionLabels } from '../detail/completion';

export type ReminderPresetId = 'in_1_hour' | 'tonight' | 'tomorrow' | 'weekend' | 'next_week';

export interface ReminderPreset {
  id: ReminderPresetId;
  label: string;
  date: Date;
}

const SATURDAY = 6;

function dayAt(base: Date, days: number, hour: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days, hour, 0, 0, 0);
}

export function reminderPresets(now: Date): ReminderPreset[] {
  let daysToWeekend = (SATURDAY - now.getDay() + 7) % 7;
  if (daysToWeekend === 0 && dayAt(now, 0, 11).getTime() <= now.getTime()) {
    daysToWeekend = 7;
  }

  const presets: Array<ReminderPreset | null> = [
    { id: 'in_1_hour', label: '1 saat sonra', date: new Date(now.getTime() + 60 * 60_000) },
    now.getHours() < 18 ? { id: 'tonight', label: 'Bu akşam 19.00', date: dayAt(now, 0, 19) } : null,
    { id: 'tomorrow', label: 'Yarın 10.00', date: dayAt(now, 1, 10) },
    { id: 'weekend', label: 'Hafta sonu (Cumartesi 11.00)', date: dayAt(now, daysToWeekend, 11) },
    { id: 'next_week', label: 'Gelecek hafta', date: dayAt(now, 7, 10) },
  ];
  return presets.filter((preset): preset is ReminderPreset => preset !== null);
}

export function reminderMessage(
  category: CategoryId,
  platform: PlatformId,
  presetId: ReminderPresetId,
): string {
  switch (category) {
    case 'recipe':
      return presetId === 'weekend' ? 'Bu tarifi hafta sonu dene' : 'Bu tarifi denemeyi unutma';
    case 'place':
      return 'Bu mekânı unutma';
    case 'product':
      return 'Bu ürüne bir daha bak';
    case 'watch_read':
      return completionLabels(category, platform).done === 'İzlendi'
        ? 'Bunu izlemeyi unutma'
        : 'Bunu okumayı unutma';
    case 'education':
      return 'Bunu öğrenmeye zaman ayır';
    case 'other':
      return 'Bunu unutma';
  }
}

import * as Haptics from 'expo-haptics';

const ignore = () => undefined;

export const haptics = {
  selection(): void {
    Haptics.selectionAsync().catch(ignore);
  },
  press(): void {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(ignore);
  },
  success(): void {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore);
  },
  warning(): void {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(ignore);
  },
};

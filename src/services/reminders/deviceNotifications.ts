import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { breakFiLigature } from '../../utils/text';
import type { NotificationPort } from './reminderService';

const CHANNEL_ID = 'reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const display = (value: string) => (Platform.OS === 'android' ? breakFiLigature(value) : value);

export const deviceNotifications: NotificationPort = {
  async ensurePermission() {
    // Android 13+'ta izin penceresi için önce kanal lazım
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Hatırlatmalar',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      return true;
    }
    return (await Notifications.requestPermissionsAsync()).granted;
  },

  schedule({ title, body, date, bookmarkId }) {
    return Notifications.scheduleNotificationAsync({
      content: { title: display(title), body: display(body), data: { bookmarkId } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: CHANNEL_ID,
      },
    });
  },

  cancel(notificationId) {
    return Notifications.cancelScheduledNotificationAsync(notificationId);
  },
};

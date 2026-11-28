import * as Notifications from 'expo-notifications';

import { useApp } from './AppProvider';

export function useDeleteBookmark(): (id: string) => Promise<void> {
  const { store } = useApp();
  return async (id) => {
    const notificationIds = await store.getState().remove(id);
    await Promise.all(
      notificationIds.map((notificationId) =>
        Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => undefined),
      ),
    );
  };
}

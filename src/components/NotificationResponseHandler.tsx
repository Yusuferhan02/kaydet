import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { useLibrary } from './AppProvider';

export function NotificationResponseHandler() {
  const response = Notifications.useLastNotificationResponse();
  const status = useLibrary((state) => state.status);

  useEffect(() => {
    if (!response || status !== 'ready') {
      return;
    }
    const bookmarkId = response.notification.request.content.data?.bookmarkId;
    // temizlemezsek sonraki açılışta yine yönlendiriyor
    Notifications.clearLastNotificationResponse();
    if (typeof bookmarkId === 'string') {
      router.push({ pathname: '/item/[id]', params: { id: bookmarkId } });
    }
  }, [response, status]);

  return null;
}

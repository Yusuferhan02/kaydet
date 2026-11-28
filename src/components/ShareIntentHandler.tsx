import { router, usePathname } from 'expo-router';
import { useShareIntent, type ShareIntent } from 'expo-share-intent';
import { useEffect, useRef } from 'react';

import { needsQuickEdit, toCaptureRequest } from '../services/sync/shareIntent';
import { useComposerStore } from '../store/composerStore';
import { showToast } from '../store/toastStore';
import { useApp, useLibrary } from './AppProvider';
import { attempt } from './attempt';
import { haptics } from './ui/haptics';

export function ShareIntentHandler() {
  const { store, syncNow } = useApp();
  const status = useLibrary((state) => state.status);
  const pathname = usePathname();
  const { hasShareIntent, shareIntent, resetShareIntent, error } = useShareIntent();
  const handled = useRef<ShareIntent | null>(null);

  useEffect(() => {
    if (error) {
      showToast('Paylaşılan içerik okunamadı.', 'error');
    }
  }, [error]);

  useEffect(() => {
    if (!hasShareIntent || status !== 'ready' || handled.current === shareIntent) {
      return;
    }
    handled.current = shareIntent;
    const request = toCaptureRequest(shareIntent);
    resetShareIntent();
    if (!request) {
      showToast('Paylaşılan içerikte bağlantı bulunamadı.', 'error');
      return;
    }
    attempt(async () => {
      const { bookmark, created } = await store.getState().capture(request);
      if (pathname !== '/') {
        router.dismissTo('/');
      }
      haptics.success();
      showToast(created ? 'Kaydedildi.' : 'Bu bağlantı zaten kayıtlı.', 'success');
      if (created && needsQuickEdit(bookmark)) {
        useComposerStore.getState().openEdit(bookmark.id);
      }
      void syncNow();
    }, 'Paylaşılan bağlantı kaydedilemedi.');
  }, [hasShareIntent, shareIntent, status, pathname, resetShareIntent, store, syncNow]);

  return null;
}

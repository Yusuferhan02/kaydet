import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useStore } from 'zustand';

import { useRepositories } from '../db/DatabaseProvider';
import { createAppServices, onReconnect, type AppServices } from '../services/appServices';
import { createLibraryStore, type LibraryState, type LibraryStore } from '../store/libraryStore';
import { showToast } from '../store/toastStore';
import { applyThemePreference } from '../theme/ThemeRoot';

interface AppContextValue {
  store: LibraryStore;
  services: AppServices;
  syncNow: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const repositories = useRepositories();
  const [value] = useState<AppContextValue>(() => {
    const store = createLibraryStore(repositories);
    const services = createAppServices(repositories, (outcome) => {
      void store.getState().refresh();
      if (outcome.kind === 'enriched' && outcome.analysisError) {
        showToast(`Derin analiz yapılamadı: ${outcome.analysisError}`, 'error');
      }
    });
    const syncNow = async () => {
      try {
        await services.queue.processPending();
      } catch {
        showToast('Bağlantı bilgileri şu an güncellenemedi.', 'error');
      }
    };
    return { store, services, syncNow };
  });

  const { store, syncNow } = value;
  const preference = useStore(store, (state) => state.settings.themePreference);
  const status = useStore(store, (state) => state.status);

  useEffect(() => {
    void store.getState().hydrate().then(syncNow);

    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void store.getState().refresh().then(syncNow);
      }
    });
    const unsubscribe = onReconnect(() => void syncNow());
    return () => {
      appState.remove();
      unsubscribe();
    };
  }, [store, syncNow]);

  useEffect(() => {
    if (status === 'ready') {
      applyThemePreference(preference);
    }
  }, [preference, status]);

  return <AppContext value={value}>{children}</AppContext>;
}

export function useApp(): AppContextValue {
  const value = use(AppContext);
  if (!value) {
    throw new Error('useApp yalnızca AppProvider içinde kullanılabilir.');
  }
  return value;
}

export function useLibrary<T>(selector: (state: LibraryState) => T): T {
  return useStore(useApp().store, selector);
}

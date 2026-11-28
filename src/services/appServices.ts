import { fetch as expoFetch } from 'expo/fetch';
import * as Network from 'expo-network';

import type { Repositories } from '../db/repositories';
import { apiKeyStore } from './ai/apiKeyStore';
import { createGeminiAnalyzer } from './ai/geminiService';
import type { FetchLike } from './http/httpClient';
import { createMetadataService } from './metadata/metadataService';
import { deviceNotifications } from './reminders/deviceNotifications';
import { createReminderService } from './reminders/reminderService';
import { createEnricher, type EnrichmentOutcome } from './sync/enrichment';
import { createSyncQueue } from './sync/syncQueue';

const deviceFetch: FetchLike = (url, init) => expoFetch(url, init);

function isReachable(state: Network.NetworkState): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

async function isOnline(): Promise<boolean> {
  try {
    return isReachable(await Network.getNetworkStateAsync());
  } catch {
    return true;
  }
}

export function onReconnect(listener: () => void): () => void {
  const subscription = Network.addNetworkStateListener((state) => {
    if (isReachable(state)) {
      listener();
    }
  });
  return () => subscription.remove();
}

export function createAppServices(
  repositories: Repositories,
  onChange: (outcome: EnrichmentOutcome) => void,
) {
  const analyze = createGeminiAnalyzer({ fetch: deviceFetch, getApiKey: apiKeyStore.get });
  const enrich = createEnricher({
    bookmarks: repositories.bookmarks,
    metadata: createMetadataService({ fetch: deviceFetch }),
    analyzeDeeply: async (input) => {
      const settings = await repositories.settings.getAll();
      if (!settings.deepAnalysisEnabled || !(await apiKeyStore.get())) {
        return null;
      }
      return analyze(input);
    },
  });

  return {
    queue: createSyncQueue({ bookmarks: repositories.bookmarks, enrich, isOnline, onChange }),
    enrich,
    apiKeys: apiKeyStore,
    reminders: createReminderService({
      reminders: repositories.reminders,
      port: deviceNotifications,
    }),
  };
}

export type AppServices = ReturnType<typeof createAppServices>;

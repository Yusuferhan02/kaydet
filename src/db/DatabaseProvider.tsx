import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { getRepositories } from './client';
import type { Repositories } from './repositories';

const RepositoriesContext = createContext<Repositories | null>(null);

type State =
  | { status: 'loading' }
  | { status: 'ready'; repositories: Repositories }
  | { status: 'error'; message: string };

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getRepositories().then(
      (repositories) => {
        if (active) {
          setState({ status: 'ready', repositories });
        }
      },
      (error: unknown) => {
        if (active) {
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : String(error),
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  if (state.status === 'ready') {
    return <RepositoriesContext value={state.repositories}>{children}</RepositoriesContext>;
  }

  return (
    <View className="flex-1 items-center justify-center bg-[#F7F7F9] px-8 dark:bg-[#0A0A0C]">
      {state.status === 'loading' ? (
        <ActivityIndicator accessibilityLabel="Arşiv açılıyor" />
      ) : (
        <>
          <Text className="text-center text-lg font-semibold text-[#151519] dark:text-[#F5F5F7]">
            Arşiv açılamadı
          </Text>
          <Text className="mt-2 text-center text-sm text-[#5C5C68] dark:text-[#9A9AA6]">
            {state.message}
          </Text>
          <Pressable
            accessibilityRole="button"
            className="mt-6 rounded-full bg-[#151519] px-6 py-3 dark:bg-[#F5F5F7]"
            onPress={() => {
              setState({ status: 'loading' });
              setAttempt((value) => value + 1);
            }}
          >
            <Text className="font-semibold text-[#F5F5F7] dark:text-[#0A0A0C]">Tekrar dene</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

export function useRepositories(): Repositories {
  const repositories = use(RepositoriesContext);
  if (!repositories) {
    throw new Error('useRepositories yalnızca DatabaseProvider içinde kullanılabilir.');
  }
  return repositories;
}

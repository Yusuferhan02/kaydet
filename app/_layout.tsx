import '../global.css';

import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppProvider } from '@/components/AppProvider';
import { LinkSheet } from '@/components/LinkSheet';
import { NotificationResponseHandler } from '@/components/NotificationResponseHandler';
import { ShareIntentHandler } from '@/components/ShareIntentHandler';
import { ToastHost } from '@/components/ui/ToastHost';
import { DatabaseProvider } from '@/db/DatabaseProvider';
import { ThemeRoot } from '@/theme/ThemeRoot';

export { ErrorBoundary } from '@/components/ErrorBoundary';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeRoot>
          <DatabaseProvider>
            <AppProvider>
              <BottomSheetModalProvider>
                <Stack screenOptions={{ headerShown: false }} />
                <LinkSheet />
                <ShareIntentHandler />
                <NotificationResponseHandler />
                <ToastHost />
              </BottomSheetModalProvider>
            </AppProvider>
          </DatabaseProvider>
        </ThemeRoot>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { colorScheme } from 'nativewind';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';

import { DEFAULT_SETTINGS, type ThemePreference } from '../types/settings';
import { themeVars } from './themeVars';
import { useTheme } from './useTheme';

colorScheme.set(DEFAULT_SETTINGS.themePreference);

export function applyThemePreference(preference: ThemePreference): void {
  colorScheme.set(preference);
}

export function ThemeRoot({ children }: { children: ReactNode }) {
  const { scheme, colors } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [colors.background]);

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          background: colors.background,
          card: colors.card,
          text: colors.text,
          border: colors.border,
        },
      }}
    >
      <View style={[{ flex: 1, backgroundColor: colors.background }, themeVars[scheme]]}>
        {children}
      </View>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

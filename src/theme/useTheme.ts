import { useColorScheme } from 'nativewind';

import { darkColors, lightColors, type ThemeColors } from './tokens';

export interface Theme {
  scheme: 'light' | 'dark';
  colors: ThemeColors;
}

export function useTheme(): Theme {
  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === 'light' ? 'light' : 'dark';
  return { scheme, colors: scheme === 'light' ? lightColors : darkColors };
}

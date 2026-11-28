import { vars } from 'nativewind';

import { darkColors, lightColors, type ThemeColors } from './tokens';

function toVars(colors: ThemeColors) {
  return vars({
    '--color-background': colors.background,
    '--color-card': colors.card,
    '--color-surface': colors.surface,
    '--color-border': colors.border,
    '--color-text': colors.text,
    '--color-text-muted': colors.textMuted,
    '--color-text-inverse': colors.textInverse,
    '--color-danger': colors.danger,
  });
}

export const themeVars = {
  dark: toVars(darkColors),
  light: toVars(lightColors),
} as const;

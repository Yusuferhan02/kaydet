import type { CategoryId } from '../types/bookmark';

// Renkler sadece burada tanımlı.
export interface ThemeColors {
  background: string;
  card: string;
  surface: string;
  border: string;
  text: string;
  textMuted: string;
  textInverse: string;
  danger: string;
  glass: string;
  glassBorder: string;
  glassText: string;
  scrim: string;
  accent: Readonly<Record<CategoryId, string>>;
}

export const darkColors: ThemeColors = {
  background: '#0A0A0C',
  card: '#151519',
  surface: '#1E1E24',
  border: 'rgba(255,255,255,0.08)',
  text: '#F5F5F7',
  textMuted: '#9A9AA6',
  textInverse: '#0A0A0C',
  danger: '#FB7185',
  glass: 'rgba(12,12,16,0.58)',
  glassBorder: 'rgba(255,255,255,0.22)',
  glassText: '#FFFFFF',
  scrim: 'rgba(0,0,0,0.6)',
  accent: {
    recipe: '#FBBF24',
    place: '#34D399',
    product: '#FB7185',
    watch_read: '#A5B4FC',
    education: '#38BDF8',
    other: '#A1A1AA',
  },
};

export const lightColors: ThemeColors = {
  background: '#F7F7F9',
  card: '#FFFFFF',
  surface: '#EEEEF2',
  border: 'rgba(10,10,12,0.09)',
  text: '#151519',
  textMuted: '#5C5C68',
  textInverse: '#FFFFFF',
  danger: '#BE123C',
  glass: 'rgba(255,255,255,0.78)',
  glassBorder: 'rgba(255,255,255,0.9)',
  glassText: '#151519',
  scrim: 'rgba(10,10,12,0.35)',
  accent: {
    recipe: '#92400E',
    place: '#065F46',
    product: '#BE123C',
    watch_read: '#4338CA',
    education: '#075985',
    other: '#52525B',
  },
};

export const THEME_PREFERENCES = ['system', 'dark', 'light'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const VIEW_MODES = ['masonry', 'list'] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

export interface AppSettings {
  themePreference: ThemePreference;
  viewMode: ViewMode;
  deepAnalysisEnabled: boolean;
  clipboardDetectionEnabled: boolean;
  onboardingCompleted: boolean;
}

export const DEFAULT_SETTINGS: Readonly<AppSettings> = {
  themePreference: 'dark',
  viewMode: 'masonry',
  deepAnalysisEnabled: false,
  clipboardDetectionEnabled: true,
  onboardingCompleted: false,
};

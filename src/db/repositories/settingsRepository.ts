import {
  DEFAULT_SETTINGS,
  THEME_PREFERENCES,
  VIEW_MODES,
  type AppSettings,
} from '../../types/settings';
import type { RepositoryContext } from './context';

type SettingParsers = { [K in keyof AppSettings]: (value: unknown) => AppSettings[K] | undefined };

const asBoolean = (value: unknown): boolean | undefined =>
  typeof value === 'boolean' ? value : undefined;

const PARSERS: SettingParsers = {
  themePreference: (value) => THEME_PREFERENCES.find((option) => option === value),
  viewMode: (value) => VIEW_MODES.find((option) => option === value),
  deepAnalysisEnabled: asBoolean,
  clipboardDetectionEnabled: asBoolean,
  onboardingCompleted: asBoolean,
};

function isSettingKey(key: string): key is keyof AppSettings {
  return Object.prototype.hasOwnProperty.call(PARSERS, key);
}

function applySetting<K extends keyof AppSettings>(
  settings: AppSettings,
  key: K,
  json: string,
): void {
  try {
    const parsed = PARSERS[key](JSON.parse(json));
    if (parsed !== undefined) {
      settings[key] = parsed;
    }
  } catch {
    // bozuk değer: varsayılan kalsın
  }
}

export function createSettingsRepository({ database }: RepositoryContext) {
  return {
    getAll(): Promise<AppSettings> {
      return database.read(async (sql) => {
        const rows = await sql.getAllAsync<{ key: string; value: string }>(
          'SELECT key, value FROM settings',
          [],
        );
        const settings: AppSettings = { ...DEFAULT_SETTINGS };
        for (const row of rows) {
          if (isSettingKey(row.key)) {
            applySetting(settings, row.key, row.value);
          }
        }
        return settings;
      });
    },

    set<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<void> {
      return database.write(async (sql) => {
        await sql.runAsync(
          `INSERT INTO settings (key, value) VALUES (?, ?)
           ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
          [key, JSON.stringify(value)],
        );
      });
    },
  };
}

export type SettingsRepository = ReturnType<typeof createSettingsRepository>;

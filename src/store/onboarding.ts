import type { BookmarkStats } from '../types/query';
import type { AppSettings } from '../types/settings';

export function shouldShowOnboarding(settings: AppSettings, stats: BookmarkStats | null): boolean {
  return !settings.onboardingCompleted && stats !== null && stats.total === 0;
}

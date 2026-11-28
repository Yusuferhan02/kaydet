import type { CategoryId, PlatformId } from '../../types/bookmark';
import { nullableText } from '../../utils/text';
import { extractFirstUrl } from '../../utils/url';
import type { CaptureRequest } from './capture';

export interface SharedPayload {
  text?: string | null;
  webUrl?: string | null;
  meta?: { title?: string } | null;
}

export function toCaptureRequest({ text, webUrl, meta }: SharedPayload): CaptureRequest | null {
  const body = text ?? '';
  const url = extractFirstUrl(body) ?? extractFirstUrl(webUrl ?? '');
  if (!url) {
    return null;
  }
  const rest = body
    .replace(url, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
  const subject = meta?.title?.trim() ?? '';
  const isRedundant = Boolean(extractFirstUrl(subject)) || rest.includes(subject);
  const parts = [isRedundant ? '' : subject, rest].filter(Boolean);
  return { input: url, sharedText: nullableText(parts.join('\n')) };
}

const NO_PREVIEW_PLATFORMS: ReadonlySet<PlatformId> = new Set(['instagram', 'tiktok']);

export function needsQuickEdit(item: { platform: PlatformId; category: CategoryId }): boolean {
  return NO_PREVIEW_PLATFORMS.has(item.platform) || item.category === 'other';
}

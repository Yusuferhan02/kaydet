import type { PlatformId } from '../../types/bookmark';
import { stripEmoji } from '../../utils/text';

const MAX_TITLE_LENGTH = 90;

const GENERIC_TITLES: readonly RegExp[] = [
  /^(instagram|tiktok|x|twitter|youtube|reddit|vimeo|facebook)$/i,
  /^tiktok - make your day$/i,
  /^- youtube$/i,
  /^(log ?in|giriş yap|sign up|kaydol)\b/i,
  /login\s*[•·|-]\s*instagram/i,
  /^just a moment/i,
  /^attention required/i,
  /^access denied/i,
  /^before you continue/i,
  /^reddit - (please wait|the heart of the internet|dive into)/i,
  /^(403|404|429|500|502|503)\b/,
  /^.{0,80}\(@\w+\) on x$/i,
];

const GENERIC_DESCRIPTIONS: readonly RegExp[] = [
  /^enjoy the videos and music you love/i,
  /^sevdiğiniz videoların ve müziklerin keyfini/i,
  /^create an account or log in to instagram/i,
  /^welcome back to instagram/i,
];

const INSTAGRAM_CAPTION = /(?:on instagram|instagram['’]da|- .{0,80}? on .{0,40}?)\s*:\s*["“]([\s\S]*?)["”]?\.?\s*$/i;

export function titleFromText(text: string | null | undefined): string | null {
  for (const line of (text ?? '').split(/\r?\n/)) {
    const cleaned = stripEmoji(line.replace(/https?:\/\/\S+/g, ' ').replace(/#\S+/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
    if (!/\p{L}.*\p{L}/u.test(cleaned)) {
      continue;
    }
    if (cleaned.length <= MAX_TITLE_LENGTH) {
      return cleaned;
    }
    const cut = cleaned.slice(0, MAX_TITLE_LENGTH);
    const lastSpace = cut.lastIndexOf(' ');
    return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
  }
  return null;
}

export function cleanSocialTitle(title: string | null, platform: PlatformId): string | null {
  const trimmed = title?.trim();
  if (!trimmed || GENERIC_TITLES.some((pattern) => pattern.test(trimmed))) {
    return null;
  }
  if (platform === 'instagram') {
    const caption = INSTAGRAM_CAPTION.exec(trimmed);
    if (caption) {
      return titleFromText(caption[1]);
    }
  }
  return trimmed;
}

export function cleanSocialDescription(
  description: string | null,
  platform: PlatformId,
): string | null {
  const trimmed = description?.trim();
  if (!trimmed || GENERIC_DESCRIPTIONS.some((pattern) => pattern.test(trimmed))) {
    return null;
  }
  if (platform === 'instagram') {
    return INSTAGRAM_CAPTION.exec(trimmed)?.[1]?.trim() || trimmed;
  }
  return trimmed;
}

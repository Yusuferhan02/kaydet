import type { BookmarkRepository, CreateBookmarkResult } from '../../db/repositories/bookmarkRepository';
import type { CategoryId } from '../../types/bookmark';
import { cleanText, nullableText } from '../../utils/text';
import { extractFirstUrl, parseLink } from '../../utils/url';
import { classifyContent } from '../classifier/smartClassifier';
import { titleFromText } from '../metadata/titles';

export interface CaptureRequest {
  input: string;
  sharedText?: string | null;
  title?: string;
  category?: CategoryId;
}

export function textAroundLink(input: string): string | null {
  const link = extractFirstUrl(input);
  return nullableText(link ? input.replace(link, ' ').replace(/[ \t]+/g, ' ') : input);
}

export async function captureLink(
  bookmarks: BookmarkRepository,
  { input, sharedText, title, category }: CaptureRequest,
): Promise<CreateBookmarkResult> {
  const link = parseLink(input);
  const text = nullableText(sharedText) ?? textAroundLink(input);
  const customTitle = cleanText(title);
  const guessedTitle = customTitle || titleFromText(text);
  const result = classifyContent({ url: link.url, title: guessedTitle, sharedText: text }, category);

  return bookmarks.create({
    url: link.url,
    title: guessedTitle || undefined,
    isTitleCustom: Boolean(customTitle),
    sharedText: text,
    category: result.category,
    categorySource: category ? 'manual' : 'auto',
    details: result.details,
    ingredients: result.ingredients,
    metadataStatus: 'pending_sync',
  });
}

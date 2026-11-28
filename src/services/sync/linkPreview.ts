import type { CategoryId } from '../../types/bookmark';
import { extractFirstUrl, fallbackTitle, parseLink, type ParsedLink } from '../../utils/url';
import { classifyContent } from '../classifier/smartClassifier';
import { titleFromText } from '../metadata/titles';
import { textAroundLink } from './capture';

export interface LinkPreview {
  link: ParsedLink;
  title: string;
  category: CategoryId;
  ingredientCount: number;
}

export function previewLink(input: string, note: string): LinkPreview | null {
  if (!extractFirstUrl(input)) {
    return null;
  }
  let link: ParsedLink;
  try {
    link = parseLink(input);
  } catch {
    return null;
  }
  const text = note.trim() || textAroundLink(input);
  const title = titleFromText(text);
  const result = classifyContent({ url: link.url, title, sharedText: text });
  return {
    link,
    title: title ?? fallbackTitle(link),
    category: result.category,
    ingredientCount: result.ingredients.length,
  };
}

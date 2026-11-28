import type { PlatformId } from '../../types/bookmark';
import type { ParsedLink } from '../../utils/url';
import { decodeEntities, resolveImageUrl } from './htmlMeta';
import { titleFromText } from './titles';

// Instagram'ın anahtarsız oEmbed'i yok.
const ENDPOINTS: Readonly<Partial<Record<PlatformId, string>>> = {
  youtube: 'https://www.youtube.com/oembed?format=json&url=',
  tiktok: 'https://www.tiktok.com/oembed?url=',
  vimeo: 'https://vimeo.com/api/oembed.json?url=',
  reddit: 'https://www.reddit.com/oembed?url=',
  x: 'https://publish.x.com/oembed?omit_script=true&url=',
};

export function canonicalContentUrl(link: ParsedLink): string {
  return link.platform === 'youtube' || link.platform === 'x' ? link.normalizedUrl : link.url;
}

export function oembedUrl(link: ParsedLink): string | null {
  const endpoint = ENDPOINTS[link.platform];
  return endpoint ? `${endpoint}${encodeURIComponent(canonicalContentUrl(link))}` : null;
}

export interface OEmbedData {
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  author: string | null;
  siteName: string | null;
}

function readString(source: Record<string, unknown>, key: string): string | null {
  const value = source[key];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

// X tweet metnini sadece embed HTML'inde veriyor
function tweetText(html: string | null): string | null {
  const paragraph = html ? /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(html)?.[1] : undefined;
  if (!paragraph) {
    return null;
  }
  const text = decodeEntities(paragraph.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
    .replace(/\bpic\.twitter\.com\/\S+/g, '')
    .trim();
  return text || null;
}

export function parseOEmbed(json: string, link: ParsedLink): OEmbedData | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) {
    return null;
  }
  const source = data as Record<string, unknown>;
  const description =
    link.platform === 'x' ? tweetText(readString(source, 'html')) : readString(source, 'description');

  return {
    title: readString(source, 'title') ?? (link.platform === 'x' ? titleFromText(description) : null),
    description,
    imageUrl: resolveImageUrl(readString(source, 'thumbnail_url'), link.url),
    author: readString(source, 'author_name'),
    siteName: readString(source, 'provider_name'),
  };
}

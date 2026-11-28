import type { ParsedLink } from '../../utils/url';
import type { Price } from '../classifier/priceExtractor';
import {
  httpRequest,
  isPublicHttpUrl,
  NETWORK_TIMEOUT_MS,
  NetworkError,
  type FetchLike,
  type HttpResult,
} from '../http/httpClient';
import { decodeHtml } from './charset';
import { parseHtmlMetadata, type HtmlMetadata } from './htmlMeta';
import { canonicalContentUrl, oembedUrl, parseOEmbed, type OEmbedData } from './oembed';
import { cleanSocialDescription, cleanSocialTitle, titleFromText } from './titles';

// tarayıcı taklidi yapmıyoruz
const REQUEST_HEADERS: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)',
  Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
  'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8',
};

export interface ResolvedMetadata {
  kind: 'resolved';
  status: 'fetched' | 'fallback';
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  author: string | null;
  siteName: string | null;
  ogType: string | null;
  price: Price | null;
  structuredType: HtmlMetadata['structuredType'];
  recipeIngredients: string[];
  finalUrl: string;
  error: string | null;
}

export type MetadataResult = ResolvedMetadata | { kind: 'retry'; error: string };

interface Failure {
  transient: boolean;
  message: string;
}

type Attempt<T> = { data: T; failure: null } | { data: null; failure: Failure | null };

const NOTHING = { data: null, failure: null } as const;

export interface MetadataServiceOptions {
  fetch: FetchLike;
  timeoutMs?: number;
}

export interface MetadataRequest {
  link: ParsedLink;
  sharedText: string | null;
}

export function createMetadataService({ fetch, timeoutMs = NETWORK_TIMEOUT_MS }: MetadataServiceOptions) {
  async function get<T>(url: string, read: (result: HttpResult) => T | null): Promise<Attempt<T>> {
    try {
      const result = await httpRequest(fetch, url, { headers: REQUEST_HEADERS }, timeoutMs);
      if (result.status >= 400) {
        const transient = result.status === 408 || result.status === 429 || result.status >= 500;
        return { data: null, failure: { transient, message: `Sunucu hatası: HTTP ${result.status}` } };
      }
      const data = read(result);
      return data === null ? NOTHING : { data, failure: null };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { data: null, failure: { transient: error instanceof NetworkError, message } };
    }
  }

  function readPage(result: HttpResult): { meta: HtmlMetadata; finalUrl: string } | null {
    if (!isPublicHttpUrl(result.finalUrl)) {
      return null;
    }
    const type = result.contentType;
    if (type.startsWith('image/')) {
      return {
        finalUrl: result.finalUrl,
        meta: { ...parseHtmlMetadata('', result.finalUrl), imageUrl: result.finalUrl },
      };
    }
    if (type && !/html|xml|text\//.test(type)) {
      return null;
    }
    return {
      finalUrl: result.finalUrl,
      meta: parseHtmlMetadata(decodeHtml(result.bytes, type), result.finalUrl),
    };
  }

  return {
    // hata fırlatmaz
    async resolve({ link, sharedText }: MetadataRequest): Promise<MetadataResult> {
      const isAllowed = isPublicHttpUrl(link.url);
      const embedTarget = isAllowed ? oembedUrl(link) : null;

      const [embed, page] = await Promise.all([
        embedTarget
          ? get<OEmbedData>(embedTarget, (result) =>
              parseOEmbed(new TextDecoder().decode(result.bytes), link),
            )
          : Promise.resolve(NOTHING),
        isAllowed ? get(canonicalContentUrl(link), readPage) : Promise.resolve(NOTHING),
      ]);

      const meta = page.data?.meta ?? null;
      const description =
        embed.data?.description ?? cleanSocialDescription(meta?.description ?? null, link.platform);
      const remoteTitle = embed.data?.title ?? cleanSocialTitle(meta?.title ?? null, link.platform);
      const imageUrl = meta?.imageUrl ?? embed.data?.imageUrl ?? null;
      const hasContent = Boolean(
        remoteTitle || description || imageUrl || meta?.recipeIngredients.length,
      );

      const failure = page.failure ?? embed.failure;
      if (!hasContent && (page.failure?.transient || embed.failure?.transient)) {
        return { kind: 'retry', error: failure?.message ?? 'Bağlantı kurulamadı.' };
      }

      let error: string | null = null;
      if (!isAllowed) {
        error = 'Yerel ağ adresleri açılmaz.';
      } else if (!hasContent) {
        error = failure?.message ?? 'Sayfa önizleme bilgisi vermiyor.';
      }

      return {
        kind: 'resolved',
        status: hasContent ? 'fetched' : 'fallback',
        title: remoteTitle ?? titleFromText(description) ?? titleFromText(sharedText),
        description,
        imageUrl,
        author: embed.data?.author ?? meta?.author ?? null,
        siteName: embed.data?.siteName ?? meta?.siteName ?? null,
        ogType: meta?.ogType ?? null,
        price: meta?.price ?? null,
        structuredType: meta?.structuredType ?? null,
        recipeIngredients: meta?.recipeIngredients ?? [],
        finalUrl: page.data?.finalUrl ?? link.url,
        error,
      };
    },
  };
}

export type MetadataService = ReturnType<typeof createMetadataService>;

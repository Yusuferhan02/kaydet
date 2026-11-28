import { CURRENCIES } from '../../types/bookmark';
import { parseAmount, type Price } from '../classifier/priceExtractor';

export interface HtmlMetadata {
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  siteName: string | null;
  author: string | null;
  ogType: string | null;
  price: Price | null;
  structuredType: 'recipe' | 'product' | null;
  recipeIngredients: string[];
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', uuml: 'ü', Uuml: 'Ü', ouml: 'ö',
  Ouml: 'Ö', ccedil: 'ç', Ccedil: 'Ç', acirc: 'â', icirc: 'î', rsquo: '’', lsquo: '‘',
  ldquo: '“', rdquo: '”', hellip: '…', ndash: '–', mdash: '—', euro: '€', pound: '£',
  middot: '·', bull: '•', laquo: '«', raquo: '»', deg: '°', frac12: '½', frac14: '¼',
  frac34: '¾',
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (match, body: string) => {
    if (body.startsWith('#')) {
      const isHex = body.charAt(1).toLowerCase() === 'x';
      const code = Number.parseInt(body.slice(isHex ? 2 : 1), isHex ? 16 : 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[body] ?? match;
  });
}

const META_OR_LINK = /<(meta|link)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
const ATTRIBUTE = /([^\s=<>"'/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
const TITLE = /<title\b[^>]*>([\s\S]*?)<\/title>/i;
const JSON_LD = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

function readAttributes(tag: string): Map<string, string> {
  const attributes = new Map<string, string>();
  ATTRIBUTE.lastIndex = 0;
  for (let match = ATTRIBUTE.exec(tag); match; match = ATTRIBUTE.exec(tag)) {
    attributes.set(
      (match[1] ?? '').toLowerCase(),
      decodeEntities(match[2] ?? match[3] ?? match[4] ?? ''),
    );
  }
  return attributes;
}

function collectMeta(html: string): Map<string, string> {
  const meta = new Map<string, string>();
  META_OR_LINK.lastIndex = 0;
  for (let match = META_OR_LINK.exec(html); match; match = META_OR_LINK.exec(html)) {
    const attributes = readAttributes(match[0]);
    const isLink = match[1]?.toLowerCase() === 'link';
    const key = isLink
      ? attributes.get('rel') === 'image_src'
        ? 'image_src'
        : undefined
      : (attributes.get('property') ?? attributes.get('name') ?? attributes.get('itemprop'));
    const value = (isLink ? attributes.get('href') : attributes.get('content'))?.trim();
    if (key && value && !meta.has(key.toLowerCase())) {
      meta.set(key.toLowerCase(), value);
    }
  }
  return meta;
}

export function resolveImageUrl(candidate: string | null, baseUrl: string): string | null {
  if (!candidate) {
    return null;
  }
  try {
    const resolved = new URL(candidate, baseUrl);
    return resolved.protocol === 'http:' || resolved.protocol === 'https:'
      ? resolved.toString()
      : null;
  } catch {
    return null;
  }
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function typesOf(node: JsonObject): string[] {
  const type = node['@type'];
  return (Array.isArray(type) ? type : [type])
    .filter((value): value is string => typeof value === 'string')
    .map((value) => value.toLowerCase());
}

function flattenNodes(value: unknown, depth = 0): JsonObject[] {
  if (depth > 4) {
    return [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => flattenNodes(item, depth + 1));
  }
  if (!isObject(value)) {
    return [];
  }
  return [value, ...flattenNodes(value['@graph'], depth + 1), ...flattenNodes(value.mainEntity, depth + 1)];
}

const MICRODATA_INGREDIENT =
  /<(li|span|p|div)\b[^>]*\bitemprop\s*=\s*["'](?:recipeIngredient|ingredients)["'][^>]*>([\s\S]*?)<\/\1>/gi;

// bazı tarif siteleri JSON-LD yerine microdata kullanıyor
function readMicrodataIngredients(html: string): string[] {
  return [...html.matchAll(MICRODATA_INGREDIENT)].map((match) =>
    (match[2] ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' '),
  );
}

function readJsonLd(html: string): JsonObject[] {
  const nodes: JsonObject[] = [];
  JSON_LD.lastIndex = 0;
  for (let match = JSON_LD.exec(html); match; match = JSON_LD.exec(html)) {
    try {
      nodes.push(...flattenNodes(JSON.parse(match[1] ?? '')));
    } catch {
      // bozuk JSON-LD çok, atla
    }
  }
  return nodes;
}

function toPrice(amount: unknown, currency: unknown): Price | null {
  const code = CURRENCIES.find((value) => value === currency);
  const value =
    typeof amount === 'number'
      ? amount
      : typeof amount === 'string'
        ? /^\d+(\.\d+)?$/.test(amount)
          ? Number(amount)
          : parseAmount(amount)
        : null;
  return code && value !== null && value > 0 ? { amount: value, currency: code } : null;
}

function offerPrice(offers: unknown): Price | null {
  for (const offer of Array.isArray(offers) ? offers : [offers]) {
    if (isObject(offer)) {
      const price = toPrice(offer.price ?? offer.lowPrice, offer.priceCurrency);
      if (price) {
        return price;
      }
    }
  }
  return null;
}

function clip(value: string | null | undefined, limit: number): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, limit) : null;
}

export function parseHtmlMetadata(html: string, baseUrl: string): HtmlMetadata {
  const meta = collectMeta(html);
  const first = (...keys: string[]) => keys.map((key) => meta.get(key)).find(Boolean) ?? null;

  const nodes = readJsonLd(html);
  const recipe = nodes.find((node) => typesOf(node).includes('recipe'));
  const product = nodes.find((node) => typesOf(node).includes('product'));
  const ingredientList = recipe?.recipeIngredient;
  const rawIngredients =
    Array.isArray(ingredientList) && ingredientList.length > 0
      ? ingredientList.filter((item): item is string => typeof item === 'string')
      : readMicrodataIngredients(html);
  const recipeIngredients = rawIngredients
    .map((item) => decodeEntities(item).trim())
    .filter(Boolean)
    .slice(0, 60);

  const titleTag = TITLE.exec(html)?.[1];
  const title =
    first('og:title', 'twitter:title') ??
    (titleTag ? decodeEntities(titleTag).replace(/\s+/g, ' ') : null);

  return {
    title: clip(title, 300),
    description: clip(first('og:description', 'twitter:description', 'description'), 5000),
    imageUrl: resolveImageUrl(
      first('og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src', 'image_src'),
      baseUrl,
    ),
    siteName: clip(first('og:site_name', 'application-name'), 100),
    author: clip(first('author', 'article:author'), 100),
    ogType: first('og:type'),
    price:
      toPrice(
        first('product:price:amount', 'og:price:amount'),
        first('product:price:currency', 'og:price:currency'),
      ) ?? offerPrice(product?.offers),
    structuredType: recipe || recipeIngredients.length > 0 ? 'recipe' : product ? 'product' : null,
    recipeIngredients,
  };
}

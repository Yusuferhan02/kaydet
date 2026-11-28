import type { BookmarkDetails, CategoryId, NewIngredientInput } from '../../types/bookmark';
import { foldText } from '../../utils/text';
import { detectPlatform } from '../../utils/url';
import { extractIngredients } from './ingredientExtractor';
import { DOMAIN_RULES, KEYWORDS, type ScoredCategory } from './keywords';
import { extractPlace, hasLocationPin, isMapUrl } from './placeExtractor';
import { extractPrice, type Price } from './priceExtractor';

const SCORED: readonly ScoredCategory[] = ['recipe', 'place', 'product', 'watch_read', 'education'];

const MIN_SCORE = 2;
const DOMAIN_SCORE = 10;
const TITLE_BONUS = 0.5;

export interface ClassificationInput {
  url: string;
  title?: string | null;
  description?: string | null;
  sharedText?: string | null;
  price?: Price | null;
  ogType?: string | null;
  structuredType?: 'recipe' | 'product' | null;
}

export interface ClassificationResult {
  category: CategoryId;
  confidence: number;
  scores: Record<ScoredCategory, number>;
  ingredients: NewIngredientInput[];
  details: BookmarkDetails;
}

function safeUrl(url: string): URL | null {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
  } catch {
    return null;
  }
}

function tokenize(text: string): string {
  return ` ${foldText(text).split(/[^a-z0-9]+/).filter(Boolean).join(' ')} `;
}

function keywordScore(haystack: string, category: ScoredCategory): number {
  let score = 0;
  for (const [keyword, weight] of KEYWORDS[category]) {
    const isPrefix = keyword.endsWith('*');
    const needle = ` ${isPrefix ? keyword.slice(0, -1) : `${keyword} `}`;
    if (haystack.includes(needle)) {
      score += weight;
    }
  }
  return score;
}

function matchesHost(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function urlWords(url: URL | null): string {
  if (!url || detectPlatform(url.hostname) !== 'web') {
    return '';
  }
  return url.pathname.replace(/[-_/.+]+/g, ' ');
}

function ingredientScore(count: number): number {
  if (count >= 3) {
    return 8;
  }
  return count === 2 ? 4 : count;
}

function pickCategory(scores: Record<ScoredCategory, number>): {
  category: CategoryId;
  confidence: number;
} {
  const ranked = SCORED.map((category) => ({ category, score: scores[category] })).sort(
    (a, b) => b.score - a.score,
  );
  const [first, second] = ranked;
  if (!first || first.score < MIN_SCORE) {
    return { category: 'other', confidence: 0 };
  }
  return {
    category: first.category,
    confidence: first.score / (first.score + (second?.score ?? 0) + MIN_SCORE),
  };
}

export function classifyContent(
  input: ClassificationInput,
  forcedCategory?: CategoryId,
): ClassificationResult {
  const title = input.title ?? '';
  const body = [input.description, input.sharedText].filter(Boolean).join('\n');
  const fullText = [title, body].filter(Boolean).join('\n');
  const url = safeUrl(input.url);

  const haystack = tokenize(`${fullText}\n${urlWords(url)}`);
  const titleHaystack = tokenize(title);

  const scores = Object.fromEntries(
    SCORED.map((category) => [
      category,
      keywordScore(haystack, category) + keywordScore(titleHaystack, category) * TITLE_BONUS,
    ]),
  ) as Record<ScoredCategory, number>;

  if (url) {
    const hostname = url.hostname.toLowerCase();
    for (const [category, domains] of DOMAIN_RULES) {
      if (domains.some((domain) => matchesHost(hostname, domain))) {
        scores[category] += DOMAIN_SCORE;
      }
    }
    const platform = detectPlatform(hostname);
    if (platform === 'youtube' || platform === 'vimeo') {
      scores.watch_read += MIN_SCORE;
    }
  }

  const ingredients = extractIngredients(fullText);
  scores.recipe += ingredientScore(ingredients.length);

  if (input.structuredType) {
    scores[input.structuredType] += DOMAIN_SCORE;
  }

  const price = input.price ?? extractPrice(fullText);
  if (price) {
    scores.product += 2;
  }
  if (input.ogType?.toLowerCase().startsWith('product')) {
    scores.product += 4;
  }

  const place = extractPlace({ text: fullText, url: input.url });
  if (isMapUrl(input.url)) {
    scores.place += DOMAIN_SCORE;
  }
  if (hasLocationPin(fullText)) {
    scores.place += 4;
  } else if (place) {
    scores.place += 1;
  }

  const picked = pickCategory(scores);
  const category = forcedCategory ?? picked.category;

  const details: BookmarkDetails = {};
  if (category === 'place' && place) {
    details.place = place;
  }
  if (category === 'product' && price) {
    details.product = { estimatedPrice: price.amount, currency: price.currency, priority: 'medium' };
  }

  return {
    category,
    confidence: forcedCategory ? 1 : picked.confidence,
    scores,
    ingredients: category === 'recipe' ? ingredients : [],
    details,
  };
}

import type { BookmarkRepository } from '../../db/repositories/bookmarkRepository';
import type {
  BookmarkDetails,
  BookmarkWithRelations,
  NewIngredientInput,
} from '../../types/bookmark';
import { parseLink } from '../../utils/url';
import type { AiAnalysis, AiInput } from '../ai/geminiService';
import { toIngredient } from '../classifier/ingredientExtractor';
import { isMapUrl } from '../classifier/placeExtractor';
import { classifyContent, type ClassificationResult } from '../classifier/smartClassifier';
import type { MetadataService } from '../metadata/metadataService';

export type EnrichmentOutcome =
  | {
      kind: 'enriched';
      bookmark: BookmarkWithRelations;
      analysisError: string | null;
    }
  | { kind: 'retry'; error: string }
  | { kind: 'missing' };

export interface EnricherDependencies {
  bookmarks: BookmarkRepository;
  metadata: MetadataService;
  analyzeDeeply?: (input: AiInput) => Promise<AiAnalysis | null>;
}

function mergeAnalysis(local: ClassificationResult, ai: AiAnalysis | null, isManual: boolean) {
  if (!ai) {
    return local;
  }
  const category = isManual || ai.category === 'other' ? local.category : ai.category;
  const details: BookmarkDetails = {};
  const place = ai.place
    ? { ...ai.place, latitude: local.details.place?.latitude ?? null, longitude: local.details.place?.longitude ?? null }
    : local.details.place;
  if (category === 'place' && place) {
    details.place = place;
  }
  const product = ai.price
    ? { estimatedPrice: ai.price.amount, currency: ai.price.currency, priority: 'medium' as const }
    : local.details.product;
  if (category === 'product' && product) {
    details.product = product;
  }
  const ingredients =
    category !== 'recipe' ? [] : ai.ingredients.length > 0 ? ai.ingredients : local.ingredients;
  return { ...local, category, details, ingredients };
}

export function createEnricher({ bookmarks, metadata, analyzeDeeply }: EnricherDependencies) {
  return async function enrich(id: string): Promise<EnrichmentOutcome> {
    const bookmark = await bookmarks.getById(id);
    if (!bookmark) {
      return { kind: 'missing' };
    }
    const remote = await metadata.resolve({
      link: parseLink(bookmark.url),
      sharedText: bookmark.sharedText,
    });
    if (remote.kind === 'retry') {
      return remote;
    }

    const isManual = bookmark.categorySource === 'manual';
    const title = bookmark.isTitleCustom ? bookmark.title : remote.title;
    const description = remote.description ?? bookmark.description;
    const local = classifyContent(
      {
        url: isMapUrl(remote.finalUrl) ? remote.finalUrl : bookmark.url,
        title,
        description,
        sharedText: bookmark.sharedText,
        price: remote.price,
        ogType: remote.ogType,
        structuredType: remote.structuredType,
      },
      isManual ? bookmark.category : undefined,
    );

    // sitenin kendi listesi tahminden iyidir
    const published = remote.recipeIngredients
      .map(toIngredient)
      .filter((item): item is NewIngredientInput => item !== null);
    if (local.category === 'recipe' && published.length > 0) {
      local.ingredients = published;
    }

    let analysis: AiAnalysis | null = null;
    let analysisError: string | null = null;
    if (analyzeDeeply) {
      try {
        analysis = await analyzeDeeply({
          url: bookmark.url,
          title: title ?? '',
          description,
          sharedText: bookmark.sharedText,
        });
      } catch (error) {
        analysisError = error instanceof Error ? error.message : String(error);
      }
    }
    const final = mergeAnalysis(local, analysis, isManual);

    const updated = await bookmarks.applyMetadata(id, {
      status: remote.status,
      title: remote.title,
      description: remote.description,
      imageUrl: remote.imageUrl,
      author: remote.author,
      siteName: remote.siteName,
      // "diğer" çıktıysa eski kategori kalsın
      category: final.category === 'other' ? undefined : final.category,
      details: final.details,
      ingredients: final.ingredients,
      error: remote.error,
    });
    return { kind: 'enriched', bookmark: updated, analysisError };
  };
}

export type Enricher = ReturnType<typeof createEnricher>;

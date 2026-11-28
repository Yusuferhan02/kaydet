import type { Repositories } from '../../db/repositories';
import type { BookmarkWithRelations, CategoryId } from '../../types/bookmark';
import { classifyContent } from '../classifier/smartClassifier';

export async function changeCategory(
  { bookmarks, ingredients }: Pick<Repositories, 'bookmarks' | 'ingredients'>,
  id: string,
  category: CategoryId,
): Promise<BookmarkWithRelations> {
  const updated = await bookmarks.update(id, { category });
  const guess = classifyContent(
    {
      url: updated.url,
      title: updated.title,
      description: updated.description,
      sharedText: updated.sharedText,
    },
    category,
  );

  const details = {
    ...(guess.details.place && !updated.details.place ? { place: guess.details.place } : {}),
    ...(guess.details.product && !updated.details.product ? { product: guess.details.product } : {}),
  };
  if (Object.keys(details).length > 0) {
    await bookmarks.update(id, { details });
  }
  if (updated.ingredients.length === 0 && guess.ingredients.length > 0) {
    await ingredients.add(id, guess.ingredients);
  }
  const result = await bookmarks.getById(id);
  return result ?? updated;
}

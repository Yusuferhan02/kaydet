import type { Ingredient } from '../../types/bookmark';

export type ShoppingListFormat = 'whatsapp' | 'notes';

export function missingIngredients(ingredients: readonly Ingredient[]): Ingredient[] {
  return ingredients.filter((item) => !item.isChecked);
}

export function formatShoppingList(
  title: string,
  ingredients: readonly Ingredient[],
  format: ShoppingListFormat,
): string | null {
  const missing = missingIngredients(ingredients);
  if (missing.length === 0) {
    return null;
  }
  if (format === 'whatsapp') {
    const heading = `*${title.replace(/[*]/g, '').trim()}*`;
    return [heading, 'Alınacaklar:', ...missing.map((item) => `• ${item.text}`)].join('\n');
  }
  return [`${title} – alışveriş listesi`, ...missing.map((item) => `☐ ${item.text}`)].join('\n');
}

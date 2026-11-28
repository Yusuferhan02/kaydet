export class BookmarkNotFoundError extends Error {
  constructor(readonly bookmarkId: string) {
    super(`Kayıt bulunamadı: ${bookmarkId}`);
    this.name = 'BookmarkNotFoundError';
  }
}

export class IngredientNotFoundError extends Error {
  constructor(readonly ingredientId: string) {
    super(`Malzeme bulunamadı: ${ingredientId}`);
    this.name = 'IngredientNotFoundError';
  }
}

export class SchemaTooNewError extends Error {
  constructor(found: number, supported: number) {
    super(
      `Veritabanı daha yeni bir uygulama sürümüne ait (şema ${found}, desteklenen ${supported}). Uygulamayı güncelleyin.`,
    );
    this.name = 'SchemaTooNewError';
  }
}

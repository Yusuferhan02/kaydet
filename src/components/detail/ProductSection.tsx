import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { parseAmount } from '../../services/classifier/priceExtractor';
import { showToast } from '../../store/toastStore';
import {
  CURRENCIES,
  PRODUCT_PRIORITIES,
  type BookmarkWithRelations,
  type ProductDetails,
  type ProductPriority,
} from '../../types/bookmark';
import { formatPrice } from '../cards/cardSummary';
import { Chip } from '../ui/Chip';
import { TextField } from '../ui/TextField';
import { Section } from './Section';
import { useBookmarkActions } from './useBookmarkActions';
import { useDraft } from './useDraft';

const PRIORITY_LABELS: Readonly<Record<ProductPriority, string>> = {
  low: 'Düşük',
  medium: 'Orta',
  high: 'Yüksek',
};

const EMPTY_PRODUCT: ProductDetails = { estimatedPrice: null, currency: 'TRY', priority: 'medium' };

export function ProductSection({ bookmark }: { bookmark: BookmarkWithRelations }) {
  const { run } = useBookmarkActions();
  const product = bookmark.details.product ?? EMPTY_PRODUCT;

  const save = (patch: Partial<ProductDetails>) =>
    run(async (repositories) => {
      const current = await repositories.bookmarks.getById(bookmark.id);
      await repositories.bookmarks.update(bookmark.id, {
        details: { product: { ...(current?.details.product ?? EMPTY_PRODUCT), ...patch } },
      });
    }, 'Ürün bilgisi kaydedilemedi.');

  const priceText =
    product.estimatedPrice === null ? '' : String(product.estimatedPrice).replace('.', ',');
  const price = useDraft(priceText, (value) => {
    const trimmed = value.trim();
    const amount = trimmed ? parseAmount(trimmed) : null;
    if (trimmed && amount === null) {
      showToast('Fiyat anlaşılamadı. Örnek: 2.499,90', 'error');
      return;
    }
    save({ estimatedPrice: amount });
  });

  return (
    <Section
      title="Ürün"
      aside={
        product.estimatedPrice === null
          ? null
          : formatPrice(product.estimatedPrice, product.currency)
      }
    >
      <TextField label="Tahmini fiyat" placeholder="ör. 2.499,90" keyboardType="decimal-pad" {...price} />
      <View className="flex-row flex-wrap gap-2">
        {CURRENCIES.map((currency) => (
          <Chip
            key={currency}
            label={currency}
            selected={product.currency === currency}
            onPress={() => save({ currency })}
          />
        ))}
      </View>
      <Text className="px-1 text-xs font-semibold text-muted">Öncelik</Text>
      <View className="flex-row flex-wrap gap-2">
        {PRODUCT_PRIORITIES.map((priority) => (
          <Chip
            key={priority}
            label={PRIORITY_LABELS[priority]}
            selected={product.priority === priority}
            onPress={() => save({ priority })}
          />
        ))}
      </View>
    </Section>
  );
}

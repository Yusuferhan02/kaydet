import {
  Bookmark,
  ChefHat,
  Clapperboard,
  GraduationCap,
  MapPin,
  ShoppingBag,
  type LucideIcon,
} from 'lucide-react-native';

import type { CategoryId } from '../types/bookmark';

export const CATEGORY_META: Readonly<Record<CategoryId, { label: string; icon: LucideIcon }>> = {
  recipe: { label: 'Yemek Tarifi', icon: ChefHat },
  place: { label: 'Mekân & Gezi', icon: MapPin },
  product: { label: 'Ürün & Alışveriş', icon: ShoppingBag },
  watch_read: { label: 'İzle & Oku', icon: Clapperboard },
  education: { label: 'Eğitim & Bilgi', icon: GraduationCap },
  other: { label: 'Diğer', icon: Bookmark },
};

export function withAlpha(hex: string, alpha: number): string {
  const channel = Math.round(Math.min(Math.max(alpha, 0), 1) * 255);
  return `${hex}${channel.toString(16).padStart(2, '0')}`;
}

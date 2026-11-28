import { Check, ListChecks, MessageCircle, Plus, Share2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, Share, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { toIngredient } from '../../services/classifier/ingredientExtractor';
import { formatShoppingList, missingIngredients } from '../../services/detail/shoppingList';
import { useTheme } from '../../theme/useTheme';
import type { BookmarkWithRelations, Ingredient } from '../../types/bookmark';
import { attempt } from '../attempt';
import { Button } from '../ui/Button';
import { haptics } from '../ui/haptics';
import { TextField } from '../ui/TextField';
import { Section } from './Section';
import { useBookmarkActions } from './useBookmarkActions';

function IngredientRow({
  item,
  onToggle,
  onRemove,
}: {
  item: Ingredient;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View className="flex-row items-center">
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.isChecked }}
        accessibilityLabel={item.text}
        className="min-h-12 flex-1 flex-row items-center gap-3 py-1.5 active:opacity-60"
        onPress={onToggle}
      >
        <View
          className="h-6 w-6 items-center justify-center rounded-lg border-2"
          style={{
            borderColor: item.isChecked ? colors.accent.recipe : colors.textMuted,
            backgroundColor: item.isChecked ? colors.accent.recipe : 'transparent',
          }}
        >
          {item.isChecked ? <Check size={15} color={colors.textInverse} strokeWidth={3.2} /> : null}
        </View>
        <Text
          className="flex-1 text-[15px] leading-5"
          style={{
            color: item.isChecked ? colors.textMuted : colors.text,
            textDecorationLine: item.isChecked ? 'line-through' : 'none',
          }}
        >
          {item.text}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.text} malzemesini kaldır`}
        className="h-11 w-11 items-center justify-center active:opacity-50"
        onPress={onRemove}
      >
        <X size={16} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

export function RecipeSection({ bookmark }: { bookmark: BookmarkWithRelations }) {
  const { run } = useBookmarkActions();
  const [newItem, setNewItem] = useState('');
  const { ingredients } = bookmark;
  const missing = missingIngredients(ingredients).length;

  const add = () => {
    const line = newItem.trim();
    if (!line) {
      return;
    }
    const input = toIngredient(line) ?? { text: line };
    setNewItem('');
    run(
      (repositories) => repositories.ingredients.add(bookmark.id, [{ ...input, source: 'manual' }]),
      'Malzeme eklenemedi.',
    );
  };

  const shareMissing = (format: 'whatsapp' | 'notes') => {
    const message = formatShoppingList(bookmark.title, ingredients, format);
    if (!message) {
      return;
    }
    attempt(async () => {
      if (format === 'whatsapp') {
        try {
          await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(message)}`);
          return;
        } catch {
          // WhatsApp yoksa normal paylaşım menüsü
        }
      }
      await Share.share({ message });
    }, 'Liste paylaşılamadı.');
  };

  return (
    <Section
      title="Alışveriş listesi"
      aside={ingredients.length > 0 ? `${ingredients.length - missing}/${ingredients.length}` : null}
    >
      {ingredients.length === 0 ? (
        <Text className="text-sm leading-5 text-muted">
          Henüz malzeme yok. Aşağıdan tek tek ekleyebilirsin.
        </Text>
      ) : (
        <View>
          {ingredients.map((item) => (
            <IngredientRow
              key={item.id}
              item={item}
              onToggle={() => {
                haptics.selection();
                run(
                  (repositories) => repositories.ingredients.setChecked(item.id, !item.isChecked),
                  'İşaret kaydedilemedi.',
                );
              }}
              onRemove={() =>
                run((repositories) => repositories.ingredients.remove(item.id), 'Malzeme kaldırılamadı.')
              }
            />
          ))}
        </View>
      )}

      <View className="flex-row items-end gap-2">
        <View className="flex-1">
          <TextField
            accessibilityLabel="Yeni malzeme"
            value={newItem}
            onChangeText={setNewItem}
            placeholder="Malzeme ekle, ör. 2 yumurta"
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={add}
          />
        </View>
        <Button label="Ekle" icon={Plus} onPress={add} disabled={!newItem.trim()} />
      </View>

      {ingredients.length > 0 ? (
        <>
          <Text className="text-xs text-muted">
            {missing === 0
              ? 'Eksik malzeme yok.'
              : `Eksikleri paylaş: işaretlemediğin ${missing} malzeme gider.`}
          </Text>
          <View className="flex-row gap-2">
            <Button
              grow
              label="WhatsApp"
              icon={MessageCircle}
              disabled={missing === 0}
              onPress={() => shareMissing('whatsapp')}
            />
            <Button
              grow
              label="Notlar"
              icon={Share2}
              disabled={missing === 0}
              onPress={() => shareMissing('notes')}
            />
          </View>
          {missing < ingredients.length ? (
            <Button
              label="İşaretleri temizle"
              icon={ListChecks}
              onPress={() =>
                run(
                  (repositories) => repositories.ingredients.uncheckAll(bookmark.id),
                  'İşaretler temizlenemedi.',
                )
              }
            />
          ) : null}
        </>
      ) : null}
    </Section>
  );
}

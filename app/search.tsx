import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { ArrowLeft, SearchX } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLibrary } from '@/components/AppProvider';
import { BookmarkCard } from '@/components/cards/BookmarkCard';
import { goBack } from '@/components/goBack';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { PLATFORM_LABELS, PlatformIcon } from '@/components/ui/PlatformIcon';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useDebouncedValue } from '@/components/useDebouncedValue';
import { useRepositories } from '@/db/DatabaseProvider';
import {
  EMPTY_FILTERS,
  hasActiveFilters,
  SEARCH_STATUSES,
  searchQuery,
  toggleValue,
  type SearchFilters,
} from '@/store/searchFilters';
import { showToast } from '@/store/toastStore';
import { CATEGORY_META } from '@/theme/categories';
import { useTheme } from '@/theme/useTheme';
import { CATEGORY_IDS, PLATFORM_IDS, type BookmarkListItem } from '@/types/bookmark';

const SEARCH_DELAY_MS = 180;

function FilterRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
    >
      {children}
    </ScrollView>
  );
}

export default function SearchScreen() {
  const { bookmarks } = useRepositories();
  const revision = useLibrary((state) => state.items);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [filters, setFilters] = useState<SearchFilters>({ ...EMPTY_FILTERS });
  const [results, setResults] = useState<BookmarkListItem[] | null>(null);
  const text = useDebouncedValue(filters.text, SEARCH_DELAY_MS);
  const { platforms, categories, status } = filters;

  useEffect(() => {
    let active = true;
    bookmarks.list(searchQuery({ text, platforms, categories, status })).then(
      (items) => {
        if (active) {
          setResults(items);
        }
      },
      () => {
        if (active) {
          setResults([]);
          showToast('Arama yapılamadı.', 'error');
        }
      },
    );
    return () => {
      active = false;
    };
  }, [bookmarks, text, platforms, categories, status, revision]);

  const patch = (next: Partial<SearchFilters>) => setFilters((current) => ({ ...current, ...next }));

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View className="flex-row items-center gap-2 px-4 pb-3 pt-1">
        <IconButton icon={ArrowLeft} label="Geri" onPress={goBack} />
        <View className="flex-1">
          <TextField
            accessibilityLabel="Arşivde ara"
            autoFocus
            autoCorrect={false}
            value={filters.text}
            onChangeText={(value) => patch({ text: value })}
            placeholder="Başlık, not, malzeme, etiket"
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>
      </View>

      <View className="gap-2 pb-2">
        <FilterRow>
          {SEARCH_STATUSES.map((option) => (
            <Chip
              key={option.id}
              label={option.label}
              selected={filters.status === option.id}
              onPress={() => patch({ status: option.id })}
            />
          ))}
        </FilterRow>
        <FilterRow>
          {PLATFORM_IDS.map((platform) => (
            <Chip
              key={platform}
              label={PLATFORM_LABELS[platform]}
              leading={(color) => <PlatformIcon platform={platform} size={14} color={color} />}
              selected={filters.platforms.includes(platform)}
              onPress={() => patch({ platforms: toggleValue(filters.platforms, platform) })}
            />
          ))}
        </FilterRow>
        <FilterRow>
          {CATEGORY_IDS.map((category) => (
            <Chip
              key={category}
              label={CATEGORY_META[category].label}
              icon={CATEGORY_META[category].icon}
              iconColor={colors.accent[category]}
              selected={filters.categories.includes(category)}
              onPress={() => patch({ categories: toggleValue(filters.categories, category) })}
            />
          ))}
        </FilterRow>
      </View>

      <View className="flex-row items-center justify-between px-5 py-1">
        <Text accessibilityLiveRegion="polite" className="text-xs font-semibold text-muted">
          {results ? `${results.length} sonuç` : 'Aranıyor'}
        </Text>
        {hasActiveFilters(filters) ? (
          <Chip label="Temizle" selected={false} onPress={() => setFilters({ ...EMPTY_FILTERS })} />
        ) : null}
      </View>

      <FlashList
        data={results ?? []}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item }) => (
          <View style={{ paddingVertical: 5 }}>
            <BookmarkCard
              item={item}
              layout="list"
              onPress={(selected) =>
                router.push({ pathname: '/item/[id]', params: { id: selected.id } })
              }
            />
          </View>
        )}
        ListEmptyComponent={
          results ? (
            <EmptyState
              icon={SearchX}
              title="Sonuç yok"
              message="Farklı bir kelime dene ya da filtreleri azalt."
              actionLabel="Filtreleri temizle"
              onAction={() => setFilters({ ...EMPTY_FILTERS })}
            />
          ) : null
        }
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
      />
    </SafeAreaView>
  );
}

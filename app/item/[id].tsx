import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  ExternalLink,
  FileQuestion,
  Pencil,
  Pin,
  PinOff,
  RefreshCw,
  Share2,
  Trash2,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, ScrollView, Share, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '@/components/AppProvider';
import { attempt } from '@/components/attempt';
import { NotesSection } from '@/components/detail/NotesSection';
import { PlaceSection } from '@/components/detail/PlaceSection';
import { ProductSection } from '@/components/detail/ProductSection';
import { RecipeSection } from '@/components/detail/RecipeSection';
import { ReminderSection } from '@/components/detail/ReminderSection';
import { useBookmarkActions } from '@/components/detail/useBookmarkActions';
import { goBack } from '@/components/goBack';
import { Button } from '@/components/ui/Button';
import { CategoryPicker } from '@/components/ui/CategoryPicker';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { haptics } from '@/components/ui/haptics';
import { IconButton } from '@/components/ui/IconButton';
import { PLATFORM_LABELS, PlatformIcon } from '@/components/ui/PlatformIcon';
import { Text } from '@/components/ui/Text';
import { useBookmark } from '@/components/useBookmark';
import { useDeleteBookmark } from '@/components/useDeleteBookmark';
import { changeCategory } from '@/services/detail/changeCategory';
import { completionLabels } from '@/services/detail/completion';
import { useComposerStore } from '@/store/composerStore';
import { showToast } from '@/store/toastStore';
import { withAlpha } from '@/theme/categories';
import { useTheme } from '@/theme/useTheme';
import type { BookmarkWithRelations } from '@/types/bookmark';

function CategorySection({ bookmark }: { bookmark: BookmarkWithRelations }) {
  switch (bookmark.category) {
    case 'recipe':
      return <RecipeSection bookmark={bookmark} />;
    case 'place':
      return <PlaceSection bookmark={bookmark} />;
    case 'product':
      return <ProductSection bookmark={bookmark} />;
    default:
      return null;
  }
}

function Detail({ bookmark }: { bookmark: BookmarkWithRelations }) {
  const { store, services, syncNow } = useApp();
  const { run } = useBookmarkActions();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const remove = useDeleteBookmark();
  const openEdit = useComposerStore((state) => state.openEdit);
  const [imageFailed, setImageFailed] = useState(false);
  const [isConfirmingDelete, setConfirmingDelete] = useState(false);
  const [showCategories, setShowCategories] = useState(false);

  const accent = colors.accent[bookmark.category];
  const labels = completionLabels(bookmark.category, bookmark.platform);
  const isDone = bookmark.completedAt !== null;

  const setCompleted = (isCompleted: boolean) => {
    if (isCompleted !== isDone) {
      haptics.success();
      attempt(async () => {
        if (isCompleted) {
          await services.reminders.clear(bookmark.id);
        }
        await store.getState().setCompleted(bookmark.id, isCompleted);
      }, 'Durum kaydedilemedi.');
    }
  };

  const openOriginal = () => attempt(() => Linking.openURL(bookmark.url), 'Bağlantı açılamadı.');

  const retryMetadata = () => {
    run(async (repositories) => {
      await repositories.bookmarks.requeueMetadata(bookmark.id);
      void syncNow();
    }, 'Yeniden denenemedi.');
    showToast('Bağlantı bilgileri yeniden isteniyor.');
  };

  const confirmDelete = () => {
    if (!isConfirmingDelete) {
      haptics.warning();
      setConfirmingDelete(true);
      return;
    }
    goBack();
    attempt(async () => {
      await remove(bookmark.id);
      showToast('Kayıt silindi.');
    }, 'Kayıt silinemedi.');
  };

  return (
    <>
      <View className="flex-row items-center gap-2 px-4 pb-2 pt-1">
        <IconButton icon={ArrowLeft} label="Geri" onPress={goBack} />
        <View className="flex-1" />
        <IconButton
          icon={Pencil}
          label="Başlığı ve kategoriyi düzenle"
          onPress={() => openEdit(bookmark.id)}
        />
        <IconButton
          icon={bookmark.isPinned ? PinOff : Pin}
          label={bookmark.isPinned ? 'Sabitlemeyi kaldır' : 'Sabitle'}
          onPress={() => {
            haptics.selection();
            attempt(
              () => store.getState().togglePinned(bookmark.id, !bookmark.isPinned),
              'Sabitleme değiştirilemedi.',
            );
          }}
        />
        <IconButton
          icon={Share2}
          label="Paylaş"
          onPress={() =>
            attempt(
              () => Share.share({ message: `${bookmark.title}\n${bookmark.url}` }),
              'Paylaşılamadı.',
            )
          }
        />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14, paddingBottom: insets.bottom + 48 }}
      >
        {bookmark.imageUrl && !imageFailed ? (
          <Image
            source={{ uri: bookmark.imageUrl }}
            contentFit="cover"
            transition={180}
            accessibilityLabel="Kapak görseli"
            onError={() => setImageFailed(true)}
            style={{
              width: '100%',
              aspectRatio: 16 / 10,
              borderRadius: 22,
              backgroundColor: withAlpha(accent, 0.14),
            }}
          />
        ) : null}

        <View className="gap-2 px-1">
          <View className="flex-row items-center gap-2">
            <PlatformIcon platform={bookmark.platform} size={15} color={colors.textMuted} />
            <Text numberOfLines={1} className="flex-1 text-[13px] text-muted">
              {[PLATFORM_LABELS[bookmark.platform], bookmark.author ?? bookmark.siteName]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
          <Text accessibilityRole="header" className="text-2xl font-extrabold leading-8 text-ink">
            {bookmark.title}
          </Text>
          {bookmark.description ? (
            <Text numberOfLines={5} className="text-[15px] leading-6 text-muted">
              {bookmark.description}
            </Text>
          ) : null}
        </View>

        <Button variant="primary" label="Orijinalini aç" icon={ExternalLink} onPress={openOriginal} />

        <View className="flex-row flex-wrap gap-2">
          <Chip label={labels.open} selected={!isDone} onPress={() => setCompleted(false)} />
          <Chip
            label={labels.done}
            icon={Check}
            iconColor={accent}
            selected={isDone}
            onPress={() => setCompleted(true)}
          />
          <Chip
            label="Kategori"
            selected={showCategories}
            onPress={() => setShowCategories((value) => !value)}
          />
        </View>
        {showCategories ? (
          <CategoryPicker
            selected={bookmark.category}
            onSelect={(category) => {
              setShowCategories(false);
              run(
                (repositories) => changeCategory(repositories, bookmark.id, category),
                'Kategori değiştirilemedi.',
              );
            }}
          />
        ) : null}

        <CategorySection bookmark={bookmark} />
        <NotesSection bookmark={bookmark} />
        <ReminderSection bookmark={bookmark} />

        {bookmark.metadataStatus !== 'fetched' ? (
          <View className="gap-2">
            <Text className="px-1 text-xs leading-5 text-muted">
              {bookmark.metadataStatus === 'pending_sync'
                ? 'Bağlantı bilgileri internet bağlantısı olunca tamamlanacak.'
                : 'Bu site önizleme bilgisi vermedi. Başlığı ve notu elle düzenleyebilirsin.'}
            </Text>
            <Button label="Bilgileri yeniden dene" icon={RefreshCw} onPress={retryMetadata} />
          </View>
        ) : null}

        <View className="flex-row gap-2">
          <Button
            grow
            label={bookmark.isArchived ? 'Arşivden çıkar' : 'Arşivle'}
            icon={bookmark.isArchived ? ArchiveRestore : Archive}
            onPress={() => {
              haptics.selection();
              attempt(async () => {
                if (!bookmark.isArchived) {
                  await services.reminders.clear(bookmark.id);
                }
                await store.getState().setArchived(bookmark.id, !bookmark.isArchived);
                showToast(bookmark.isArchived ? 'Arşivden çıkarıldı.' : 'Arşivlendi.', 'success');
              }, 'Arşiv durumu değiştirilemedi.');
            }}
          />
          <Button
            grow
            variant="danger"
            label={isConfirmingDelete ? 'Tekrar dokun' : 'Sil'}
            icon={Trash2}
            onPress={confirmDelete}
          />
        </View>
      </ScrollView>
    </>
  );
}

export default function ItemScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : null;
  const result = useBookmark(id);
  const { store } = useApp();
  const { colors } = useTheme();
  const markedId = useRef<string | null>(null);
  const isUnviewed = result.status === 'ready' && result.bookmark.viewedAt === null;

  useEffect(() => {
    if (id && isUnviewed && markedId.current !== id) {
      markedId.current = id;
      attempt(() => store.getState().setReviewed(id, true), 'Durum kaydedilemedi.');
    }
  }, [id, isUnviewed, store]);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {result.status === 'ready' ? (
          <Detail key={result.bookmark.id} bookmark={result.bookmark} />
        ) : result.status === 'loading' ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator accessibilityLabel="Kayıt okunuyor" color={colors.text} />
          </View>
        ) : (
          <EmptyState
            icon={FileQuestion}
            title="Kayıt bulunamadı"
            message="Bu kayıt silinmiş olabilir."
            actionLabel="Ana ekrana dön"
            onAction={() => router.replace('/')}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

import { FlashList } from '@shopify/flash-list';
import { Redirect, router } from 'expo-router';
import {
  Bookmark,
  CircleCheck,
  Layers,
  CloudOff,
  LayoutGrid,
  Plus,
  Rows3,
  Search,
  Settings,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, Share, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';
import { useApp, useLibrary } from '@/components/AppProvider';
import { attempt } from '@/components/attempt';
import { BookmarkCard } from '@/components/cards/BookmarkCard';
import { BookmarkMenuSheet, type MenuAction } from '@/components/cards/BookmarkMenuSheet';
import { Button } from '@/components/ui/Button';
import { CategoryChips } from '@/components/ui/CategoryChips';
import { ClipboardPill } from '@/components/ui/ClipboardPill';
import { Fab } from '@/components/ui/Fab';
import { EmptyState } from '@/components/ui/EmptyState';
import { haptics } from '@/components/ui/haptics';
import { IconButton } from '@/components/ui/IconButton';
import { useClipboardCandidate } from '@/components/useClipboardCandidate';
import { useDeleteBookmark } from '@/components/useDeleteBookmark';
import { needsQuickEdit } from '@/services/sync/shareIntent';
import { useComposerStore } from '@/store/composerStore';
import { shouldShowOnboarding } from '@/store/onboarding';
import { showToast } from '@/store/toastStore';
import { useTheme } from '@/theme/useTheme';
import type { BookmarkListItem } from '@/types/bookmark';

const TABLET_WIDTH = 700;

export default function HomeScreen() {
  const { store, syncNow } = useApp();
  const status = useLibrary((state) => state.status);
  const error = useLibrary((state) => state.error);
  const items = useLibrary((state) => state.items);
  const stats = useLibrary((state) => state.stats);
  const chipId = useLibrary((state) => state.chipId);
  const settings = useLibrary((state) => state.settings);
  const viewMode = settings.viewMode;
  const clipboardEnabled = useLibrary((state) => state.settings.clipboardDetectionEnabled);

  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { candidate, dismiss } = useClipboardCandidate(clipboardEnabled && status === 'ready');
  const [menuItem, setMenuItem] = useState<BookmarkListItem | null>(null);
  const [isRefreshing, setRefreshing] = useState(false);
  const [isSaving, setSaving] = useState(false);

  const hasRecords = (stats?.total ?? 0) > 0;
  useEffect(() => {
    if (status === 'ready' && hasRecords && !settings.onboardingCompleted) {
      attempt(
        () => store.getState().updateSetting('onboardingCompleted', true),
        'Ayar kaydedilemedi.',
      );
    }
  }, [status, hasRecords, settings.onboardingCompleted, store]);

  const isMasonry = viewMode === 'masonry';
  const columns = isMasonry ? (width >= TABLET_WIDTH ? 3 : 2) : 1;
  const actions = store.getState();
  const deleteBookmark = useDeleteBookmark();
  const openAdd = useComposerStore((state) => state.openAdd);

  const open = (item: BookmarkListItem) => {
    router.push({ pathname: '/item/[id]', params: { id: item.id } });
  };

  const runMenuAction = (action: MenuAction, item: BookmarkListItem) => {
    setMenuItem(null);
    if (action === 'share') {
      attempt(() => Share.share({ message: `${item.title}\n${item.url}` }), 'Paylaşılamadı.');
    } else if (action === 'togglePin') {
      haptics.selection();
      attempt(() => actions.togglePinned(item.id, !item.isPinned), 'Sabitleme değiştirilemedi.');
    } else if (action === 'toggleReviewed') {
      haptics.success();
      attempt(() => actions.setReviewed(item.id, item.viewedAt === null), 'Durum değiştirilemedi.');
    } else {
      haptics.warning();
      attempt(async () => {
        await deleteBookmark(item.id);
        showToast('Kayıt silindi.');
      }, 'Kayıt silinemedi.');
    }
  };

  const saveFromClipboard = () => {
    if (!candidate) {
      return;
    }
    setSaving(true);
    attempt(async () => {
      try {
        const { bookmark, created } = await actions.capture({ input: candidate.text });
        dismiss();
        haptics.success();
        showToast(created ? 'Kaydedildi.' : 'Bu bağlantı zaten kayıtlı.', 'success');
        if (created && needsQuickEdit(bookmark)) {
          useComposerStore.getState().openEdit(bookmark.id);
        }
        void syncNow();
      } finally {
        setSaving(false);
      }
    }, 'Bağlantı kaydedilemedi.');
  };

  const pullToRefresh = () => {
    setRefreshing(true);
    attempt(async () => {
      try {
        await syncNow();
        await actions.refresh();
      } finally {
        setRefreshing(false);
      }
    }, 'Yenilenemedi.');
  };

  const addSamples = () => {
    attempt(async () => {
      await actions.addSamples();
      haptics.success();
      showToast('Örnek içerik eklendi.', 'success');
    }, 'Örnek içerik eklenemedi.');
  };

  const renderEmpty = () => {
    if (!stats || stats.total === 0) {
      return (
        <EmptyState
          icon={Bookmark}
          title="Arşivin boş"
          message="Artı düğmesiyle ya da başka bir uygulamadaki Paylaş menüsünden bağlantı ekle."
          actionLabel="Örnek İçerik Ekle"
          onAction={addSamples}
        />
      );
    }
    return (
      <EmptyState
        icon={CircleCheck}
        title={chipId === 'unreviewed' ? 'Hepsine baktın' : 'Burada henüz bir şey yok'}
        message={
          chipId === 'unreviewed'
            ? 'İncelenmemiş kayıt kalmadı.'
            : 'Bu filtreye uyan bir kayıt bulunmuyor.'
        }
        actionLabel={chipId === 'all' ? 'Örnek İçerik Ekle' : 'Tümünü göster'}
        onAction={chipId === 'all' ? addSamples : () => attempt(() => actions.setChip('all'), 'Liste okunamadı.')}
      />
    );
  };

  const subtitle = stats
    ? [
        `${stats.active} kayıt`,
        `${stats.unreviewed} incelenmemiş`,
        stats.pendingSync > 0 ? `${stats.pendingSync} bekliyor` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Arşiv açılıyor';

  if (status === 'ready' && shouldShowOnboarding(settings, stats)) {
    return <Redirect href="/onboarding" />;
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View className="flex-row items-center gap-2 px-4 pb-3 pt-2">
        <View className="flex-1">
          <Text accessibilityRole="header" className="text-[32px] font-extrabold leading-9 text-ink">
            Kaydet
          </Text>
          <Text className="mt-0.5 text-[13px] text-muted">{subtitle}</Text>
        </View>
        <IconButton icon={Search} label="Arşivde ara" onPress={() => router.push('/search')} />
        <IconButton
          icon={isMasonry ? Rows3 : LayoutGrid}
          label={isMasonry ? 'Kompakt listeye geç' : 'Izgara görünümüne geç'}
          onPress={() => {
            haptics.selection();
            attempt(
              () => actions.updateSetting('viewMode', isMasonry ? 'list' : 'masonry'),
              'Görünüm kaydedilemedi.',
            );
          }}
        />
        <IconButton icon={Settings} label="Ayarlar" onPress={() => router.push('/settings')} />
      </View>

      {stats ? (
        <View className="pb-2">
          <CategoryChips
            selected={chipId}
            stats={stats}
            onSelect={(id) => attempt(() => actions.setChip(id), 'Liste okunamadı.')}
          />
        </View>
      ) : null}

      {stats && stats.unreviewed > 0 && (chipId === 'all' || chipId === 'unreviewed') ? (
        <View className="px-4 pb-1 pt-1">
          <Button
            icon={Layers}
            label={`Hızlı inceleme · ${stats.unreviewed} kayıt`}
            onPress={() => router.push('/review')}
          />
        </View>
      ) : null}

      {status === 'loading' ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator accessibilityLabel="Kayıtlar okunuyor" color={colors.text} />
        </View>
      ) : status === 'error' ? (
        <EmptyState
          icon={CloudOff}
          title="Kayıtlar okunamadı"
          message={error ?? 'Beklenmeyen bir hata oluştu.'}
          actionLabel="Tekrar dene"
          onAction={() => attempt(() => actions.hydrate(), 'Kayıtlar okunamadı.')}
        />
      ) : (
        <FlashList
          // sütun sayısı değişince liste baştan kurulmalı
          key={`${viewMode}-${columns}`}
          data={items}
          masonry={isMasonry}
          numColumns={columns}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={{ paddingHorizontal: 5, paddingVertical: 5 }}>
              <BookmarkCard item={item} layout={viewMode} onPress={open} onLongPress={setMenuItem} />
            </View>
          )}
          ListEmptyComponent={renderEmpty()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 11, paddingBottom: insets.bottom + 96 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={pullToRefresh}
              tintColor={colors.text}
              colors={[colors.text]}
              progressBackgroundColor={colors.surface}
            />
          }
        />
      )}

      <Fab
        icon={Plus}
        label="Bağlantı ekle"
        bottom={insets.bottom + (candidate ? 92 : 20)}
        onPress={() => openAdd()}
      />

      {candidate ? (
        <ClipboardPill
          link={candidate.link}
          isSaving={isSaving}
          bottomOffset={insets.bottom + 16}
          onSave={saveFromClipboard}
          onDismiss={dismiss}
        />
      ) : null}

      <BookmarkMenuSheet item={menuItem} onAction={runMenuAction} onClose={() => setMenuItem(null)} />
    </SafeAreaView>
  );
}

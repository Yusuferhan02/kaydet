import { router } from 'expo-router';
import { Archive, ArrowLeft, Check, Eye, PartyPopper, Undo2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '@/components/AppProvider';
import { attempt } from '@/components/attempt';
import { goBack } from '@/components/goBack';
import { SwipeCard } from '@/components/review/SwipeCard';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { haptics } from '@/components/ui/haptics';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { useRepositories } from '@/db/DatabaseProvider';
import { applyReviewDecision, type ReviewDecision } from '@/services/review/reviewActions';
import { showToast } from '@/store/toastStore';
import { useTheme } from '@/theme/useTheme';
import type { BookmarkListItem } from '@/types/bookmark';

export default function ReviewScreen() {
  const { bookmarks } = useRepositories();
  const { store, services } = useApp();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [queue, setQueue] = useState<BookmarkListItem[] | null>(null);
  const [position, setPosition] = useState(0);
  const [history, setHistory] = useState<Array<() => Promise<void>>>([]);
  const [resetCount, setResetCount] = useState(0);
  const isBusy = useRef(false);

  useEffect(() => {
    let active = true;
    bookmarks.list({ review: 'unreviewed', sort: 'oldest', pinnedFirst: false }).then(
      (items) => {
        if (active) {
          setQueue(items);
        }
      },
      () => {
        if (active) {
          setQueue([]);
          showToast('Kayıtlar okunamadı.', 'error');
        }
      },
    );
    return () => {
      active = false;
    };
  }, [bookmarks]);

  const current = queue?.[position] ?? null;

  const decide = (decision: ReviewDecision) => {
    if (!current || isBusy.current) {
      return;
    }
    isBusy.current = true;
    if (decision === 'complete') {
      haptics.success();
    } else {
      haptics.selection();
    }
    attempt(async () => {
      try {
        // detay ekranında silinmiş olabilir
        if (!(await bookmarks.getById(current.id))) {
          setPosition((value) => value + 1);
          return;
        }
        const undo = await applyReviewDecision(bookmarks, current.id, decision);
        if (decision !== 'keep') {
          await services.reminders.clear(current.id);
        }
        setHistory((entries) => [...entries, undo]);
        setPosition((value) => value + 1);
        await store.getState().refresh();
      } catch (error) {
        setResetCount((value) => value + 1);
        throw error;
      } finally {
        isBusy.current = false;
      }
    }, 'Karar kaydedilemedi.');
  };

  const undoLast = () => {
    const undo = history.at(-1);
    if (!undo || isBusy.current) {
      return;
    }
    isBusy.current = true;
    haptics.selection();
    attempt(async () => {
      try {
        await undo();
        setHistory((entries) => entries.slice(0, -1));
        setPosition((value) => value - 1);
        setResetCount((value) => value + 1);
        await store.getState().refresh();
      } finally {
        isBusy.current = false;
      }
    }, 'Geri alınamadı.');
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View className="flex-row items-center gap-3 px-4 pb-3 pt-1">
        <IconButton icon={ArrowLeft} label="Geri" onPress={goBack} />
        <View className="flex-1">
          <Text accessibilityRole="header" className="text-xl font-extrabold text-ink">
            Hızlı inceleme
          </Text>
          <Text accessibilityLiveRegion="polite" className="text-[13px] text-muted">
            {queue && current ? `${position + 1} / ${queue.length}` : 'Gelen kutusu'}
          </Text>
        </View>
        {history.length > 0 ? <IconButton icon={Undo2} label="Son kararı geri al" onPress={undoLast} /> : null}
      </View>

      {!queue ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator accessibilityLabel="Kayıtlar okunuyor" color={colors.text} />
        </View>
      ) : current ? (
        <>
          <View className="flex-1 px-5 pb-4">
            <SwipeCard
              key={`${current.id}-${resetCount}`}
              item={current}
              onSwipeLeft={() => decide('archive')}
              onSwipeRight={() => decide('keep')}
            >
              <Button
                label="Ayrıntıları aç"
                onPress={() => router.push({ pathname: '/item/[id]', params: { id: current.id } })}
              />
            </SwipeCard>
          </View>
          <View className="gap-2 px-5" style={{ paddingBottom: insets.bottom + 16 }}>
            <View className="flex-row gap-2">
              <Button grow label="Arşivle" icon={Archive} onPress={() => decide('archive')} />
              <Button grow label="Sakla" icon={Eye} onPress={() => decide('keep')} />
            </View>
            <Button variant="primary" label="Tamamlandı" icon={Check} onPress={() => decide('complete')} />
          </View>
        </>
      ) : (
        <EmptyState
          icon={PartyPopper}
          title="Gelen kutusu boş"
          message={
            history.length > 0
              ? `${history.length} kayda karar verdin.`
              : 'İncelenmemiş kayıt kalmadı.'
          }
          actionLabel="Ana ekrana dön"
          onAction={goBack}
        />
      )}
    </SafeAreaView>
  );
}

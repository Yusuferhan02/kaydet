import * as Clipboard from 'expo-clipboard';
import { Check, ClipboardPaste } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useRepositories } from '../db/DatabaseProvider';
import { changeCategory } from '../services/detail/changeCategory';
import { previewLink } from '../services/sync/linkPreview';
import { needsQuickEdit } from '../services/sync/shareIntent';
import { useComposerStore } from '../store/composerStore';
import { showToast } from '../store/toastStore';
import { CATEGORY_META } from '../theme/categories';
import { useTheme } from '../theme/useTheme';
import type { BookmarkWithRelations, CategoryId } from '../types/bookmark';
import { useApp } from './AppProvider';
import { attempt } from './attempt';
import { Button } from './ui/Button';
import { CategoryPicker } from './ui/CategoryPicker';
import { haptics } from './ui/haptics';
import { PLATFORM_LABELS, PlatformIcon } from './ui/PlatformIcon';
import { Sheet } from './ui/Sheet';
import { TextField } from './ui/TextField';
import { useBookmark } from './useBookmark';

function AddForm({ initialInput }: { initialInput: string }) {
  const { store, syncNow } = useApp();
  const { colors } = useTheme();
  const { close, openEdit } = useComposerStore.getState();
  const [input, setInput] = useState(initialInput);
  const [note, setNote] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [isSaving, setSaving] = useState(false);
  const preview = previewLink(input, note);

  const paste = () => {
    attempt(async () => {
      const text = await Clipboard.getStringAsync();
      if (text.trim()) {
        setInput(text.trim().slice(0, 5000));
      } else {
        showToast('Panoda metin yok.');
      }
    }, 'Pano okunamadı.');
  };

  const save = () => {
    if (!preview || isSaving) {
      return;
    }
    setSaving(true);
    attempt(async () => {
      try {
        const { bookmark, created } = await store.getState().capture({
          input,
          sharedText: note,
          title,
          category: category ?? undefined,
        });
        haptics.success();
        showToast(created ? 'Kaydedildi.' : 'Bu bağlantı zaten kayıtlı.', 'success');
        // başlık ya da kategori elle seçildiyse tekrar sorma
        if (created && !title.trim() && !category && needsQuickEdit(bookmark)) {
          openEdit(bookmark.id);
        } else {
          close();
        }
        void syncNow();
      } finally {
        setSaving(false);
      }
    }, 'Bağlantı kaydedilemedi.');
  };

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="px-1 text-xl font-bold text-ink">
        Bağlantı ekle
      </Text>
      <TextField
        inSheet
        label="Bağlantı"
        value={input}
        onChangeText={setInput}
        placeholder="https://…"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <Button label="Panodan yapıştır" icon={ClipboardPaste} onPress={paste} />

      {preview ? (
        <>
          <View className="flex-row items-center gap-2 px-1">
            <PlatformIcon platform={preview.link.platform} size={16} color={colors.text} />
            <Text className="flex-1 text-[13px] text-muted">
              {[
                PLATFORM_LABELS[preview.link.platform],
                CATEGORY_META[category ?? preview.category].label,
                preview.ingredientCount > 0 ? `${preview.ingredientCount} malzeme` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
          <TextField
            inSheet
            multiline
            label="Açıklama (isteğe bağlı)"
            value={note}
            onChangeText={setNote}
            placeholder="Gönderinin açıklamasını yapıştır; malzeme ve konum buradan çıkarılır."
          />
          <TextField
            inSheet
            label="Başlık (isteğe bağlı)"
            value={title}
            onChangeText={setTitle}
            placeholder={preview.title}
          />
          <CategoryPicker
            selected={category ?? preview.category}
            onSelect={setCategory}
          />
        </>
      ) : input.trim() ? (
        <Text accessibilityLiveRegion="polite" className="px-1 text-[13px] text-danger">
          Bu metinde geçerli bir web bağlantısı bulunamadı.
        </Text>
      ) : null}

      <Button
        variant="primary"
        icon={Check}
        label={isSaving ? 'Kaydediliyor' : 'Kaydet'}
        disabled={!preview || isSaving}
        onPress={save}
      />
    </View>
  );
}

function QuickEditFields({ bookmark }: { bookmark: BookmarkWithRelations }) {
  const repositories = useRepositories();
  const { store } = useApp();
  const { close } = useComposerStore.getState();
  const [title, setTitle] = useState(bookmark.title);
  const [category, setCategory] = useState(bookmark.category);

  const save = () => {
    attempt(async () => {
      const nextTitle = title.trim();
      if (nextTitle && nextTitle !== bookmark.title) {
        await repositories.bookmarks.update(bookmark.id, { title: nextTitle });
      }
      if (category !== bookmark.category) {
        await changeCategory(repositories, bookmark.id, category);
      }
      await store.getState().refresh();
      haptics.success();
      close();
    }, 'Değişiklik kaydedilemedi.');
  };

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="px-1 text-xl font-bold text-ink">
        Hızlı düzenle
      </Text>
      <Text className="px-1 text-[13px] text-muted">
        Kaydedildi. İstersen başlığı ve kategoriyi düzelt.
      </Text>
      <TextField
        inSheet
        label="Başlık"
        value={title}
        onChangeText={setTitle}
        selectTextOnFocus
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <CategoryPicker selected={category} onSelect={setCategory} />
      <Button variant="primary" icon={Check} label="Tamam" onPress={save} />
    </View>
  );
}

function QuickEditForm({ bookmarkId }: { bookmarkId: string }) {
  const result = useBookmark(bookmarkId);
  return result.status === 'ready' ? (
    <QuickEditFields key={bookmarkId} bookmark={result.bookmark} />
  ) : (
    <View className="h-40" />
  );
}

export function LinkSheet() {
  const state = useComposerStore((store) => store.state);
  const close = useComposerStore((store) => store.close);

  return (
    <Sheet visible={state.kind !== 'closed'} onClose={close}>
      {state.kind === 'add' ? (
        <AddForm key={state.initialInput} initialInput={state.initialInput} />
      ) : state.kind === 'edit' ? (
        <QuickEditForm bookmarkId={state.bookmarkId} />
      ) : null}
    </Sheet>
  );
}

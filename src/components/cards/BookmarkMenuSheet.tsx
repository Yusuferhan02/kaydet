import { Eye, EyeOff, Pin, PinOff, Share2, Trash2, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '../../theme/useTheme';
import type { BookmarkListItem } from '../../types/bookmark';
import { Sheet } from '../ui/Sheet';

export type MenuAction = 'share' | 'togglePin' | 'toggleReviewed' | 'delete';

interface Props {
  item: BookmarkListItem | null;
  onAction: (action: MenuAction, item: BookmarkListItem) => void;
  onClose: () => void;
}

function Row({ icon: Icon, label, color, onPress }: {
  icon: LucideIcon;
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className="h-14 flex-row items-center gap-4 rounded-2xl px-3 active:bg-surface"
      onPress={onPress}
    >
      <Icon size={20} color={color} strokeWidth={2} />
      <Text className="text-base font-medium" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function BookmarkMenuSheet({ item, onAction, onClose }: Props) {
  const { colors } = useTheme();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const isCompleted = item !== null && item.completedAt !== null;
  const isReviewed = item !== null && (item.viewedAt !== null || isCompleted);
  const isConfirming = item !== null && confirmingId === item.id;

  const run = (action: MenuAction) => {
    if (item) {
      onAction(action, item);
    }
  };

  return (
    <Sheet
      visible={item !== null}
      onClose={() => {
        setConfirmingId(null);
        onClose();
      }}
    >
      {item ? (
        <>
          <Text numberOfLines={2} className="px-3 pb-2 text-sm font-medium text-muted">
            {item.title}
          </Text>
          <Row icon={Share2} label="Paylaş" color={colors.text} onPress={() => run('share')} />
          <Row
            icon={item.isPinned ? PinOff : Pin}
            label={item.isPinned ? 'Sabitlemeyi kaldır' : 'Sabitle'}
            color={colors.text}
            onPress={() => run('togglePin')}
          />
          {isCompleted ? null : (
            <Row
              icon={isReviewed ? EyeOff : Eye}
              label={isReviewed ? 'İncelenmedi yap' : 'İncelendi işaretle'}
              color={colors.text}
              onPress={() => run('toggleReviewed')}
            />
          )}
          <Row
            icon={Trash2}
            label={isConfirming ? 'Silmek için tekrar dokun' : 'Sil'}
            color={colors.danger}
            onPress={() => (isConfirming ? run('delete') : setConfirmingId(item.id))}
          />
        </>
      ) : null}
    </Sheet>
  );
}

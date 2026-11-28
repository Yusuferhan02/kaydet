import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  useBottomSheetSpringConfigs,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useEffect, useRef, type ReactNode } from 'react';
import { Keyboard, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../theme/useTheme';

interface Props {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function Sheet({ visible, onClose, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const sheet = useRef<BottomSheetModal>(null);
  const animationConfigs = useBottomSheetSpringConfigs({ damping: 28, stiffness: 260, mass: 0.9 });

  // Hiç açılmamış modalda dismiss() çağırınca gorhom takılıyor,
  // sonraki present() bir şey çizmiyor.
  const isPresented = useRef(false);

  useEffect(() => {
    if (visible) {
      isPresented.current = true;
      sheet.current?.present();
    } else if (isPresented.current) {
      Keyboard.dismiss();
      sheet.current?.dismiss();
    }
  }, [visible]);

  return (
    <BottomSheetModal
      ref={sheet}
      animationConfigs={animationConfigs}
      enableDynamicSizing
      maxDynamicContentSize={height - insets.top - 24}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      onDismiss={() => {
        isPresented.current = false;
        onClose();
      }}
      backdropComponent={(props: BottomSheetBackdropProps) => (
        <BottomSheetBackdrop
          {...props}
          appearsOnIndex={0}
          disappearsOnIndex={-1}
          opacity={1}
          style={[props.style, { backgroundColor: colors.scrim }]}
        />
      )}
      backgroundStyle={{ backgroundColor: colors.card, borderRadius: 28 }}
      handleIndicatorStyle={{ backgroundColor: colors.textMuted, width: 40 }}
    >
      <BottomSheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 16 }}
      >
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

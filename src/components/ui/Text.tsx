import { Children, type ReactNode } from 'react';
import { Text as NativeText, type TextProps } from 'react-native';

import { breakFiLigature } from '../../utils/text';

function withoutLigatures(children: ReactNode): ReactNode {
  if (typeof children === 'string') {
    return breakFiLigature(children);
  }
  return Array.isArray(children) ? Children.map(children, withoutLigatures) : children;
}

// Yazılar buradan geçmeli. Android fontu "fi"yi birleştirip i'nin noktasını yutuyor
// (tarifi -> tarifı). fontVariant yeni mimaride işe yaramadı.
export function Text({ children, ...props }: TextProps) {
  return <NativeText {...props}>{withoutLigatures(children)}</NativeText>;
}

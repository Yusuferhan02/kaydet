import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useRepositories } from '../db/DatabaseProvider';
import { findClipboardCandidate } from '../services/sync/clipboardCandidate';
import type { ParsedLink } from '../utils/url';

const MAX_CLIPBOARD_LENGTH = 5_000;
// Android pencere odaklanmadan panoyu boş veriyor
const FOCUS_DELAY_MS = 400;

export interface ClipboardCandidate {
  link: ParsedLink;
  text: string;
}

export function useClipboardCandidate(isEnabled: boolean) {
  const { bookmarks } = useRepositories();
  const [candidate, setCandidate] = useState<ClipboardCandidate | null>(null);
  const dismissed = useRef(new Set<string>());

  useEffect(() => {
    if (!isEnabled) {
      return;
    }
    let isActive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const check = async () => {
      try {
        if (!(await Clipboard.hasStringAsync())) {
          return;
        }
        const text = (await Clipboard.getStringAsync()).slice(0, MAX_CLIPBOARD_LENGTH);
        const link = await findClipboardCandidate(
          text,
          async (url) => (await bookmarks.findByUrl(url)) !== null,
          dismissed.current,
        );
        if (isActive) {
          setCandidate(link ? { link, text } : null);
        }
      } catch {
        // pano okunamadıysa öneri gösterme
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void check(), FOCUS_DELAY_MS);
    };

    schedule();
    const change = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        schedule();
      }
    });
    const focus = AppState.addEventListener('focus', schedule);
    return () => {
      isActive = false;
      clearTimeout(timer);
      change.remove();
      focus.remove();
    };
  }, [isEnabled, bookmarks]);

  const dismiss = useCallback(() => {
    setCandidate((current) => {
      if (current) {
        dismissed.current.add(current.link.normalizedUrl);
      }
      return null;
    });
  }, []);

  return { candidate: isEnabled ? candidate : null, dismiss };
}

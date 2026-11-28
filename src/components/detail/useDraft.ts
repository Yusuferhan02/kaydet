import { useCallback, useEffect, useRef, useState } from 'react';

// Odak gidince ya da ekrandan çıkınca kaydeder.
export function useDraft(saved: string, commit: (value: string) => void) {
  const [state, setState] = useState({ saved, value: saved });
  const pending = useRef<string | null>(null);
  const latestCommit = useRef(commit);

  if (state.saved !== saved) {
    setState({ saved, value: saved });
  }

  useEffect(() => {
    latestCommit.current = commit;
  });

  const flush = useCallback(() => {
    const next = pending.current;
    if (next !== null) {
      pending.current = null;
      latestCommit.current(next);
    }
  }, []);

  useEffect(() => flush, [flush]);

  return {
    value: state.value,
    onChangeText: (value: string) => {
      pending.current = value;
      setState({ saved, value });
    },
    onBlur: flush,
  };
}

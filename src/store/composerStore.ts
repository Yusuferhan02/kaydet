import { create } from 'zustand';

export type ComposerState =
  | { kind: 'closed' }
  | { kind: 'add'; initialInput: string }
  | { kind: 'edit'; bookmarkId: string };

interface ComposerStore {
  state: ComposerState;
  openAdd(initialInput?: string): void;
  openEdit(bookmarkId: string): void;
  close(): void;
}

export const useComposerStore = create<ComposerStore>()((set) => ({
  state: { kind: 'closed' },
  openAdd: (initialInput = '') => set({ state: { kind: 'add', initialInput } }),
  openEdit: (bookmarkId) => set({ state: { kind: 'edit', bookmarkId } }),
  close: () => set({ state: { kind: 'closed' } }),
}));

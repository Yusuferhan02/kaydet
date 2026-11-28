import { create } from 'zustand';

export type ToastTone = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastState {
  toast: Toast | null;
  show(message: string, tone?: ToastTone): void;
  dismiss(id: number): void;
}

let nextId = 0;

export const useToastStore = create<ToastState>()((set, get) => ({
  toast: null,
  show(message, tone = 'info') {
    set({ toast: { id: (nextId += 1), message, tone } });
  },
  dismiss(id) {
    if (get().toast?.id === id) {
      set({ toast: null });
    }
  },
}));

export function showToast(message: string, tone?: ToastTone): void {
  useToastStore.getState().show(message, tone);
}

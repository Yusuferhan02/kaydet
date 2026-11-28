import { showToast } from '../store/toastStore';

export function attempt(task: () => Promise<unknown>, failureMessage: string): void {
  task().catch(() => showToast(failureMessage, 'error'));
}

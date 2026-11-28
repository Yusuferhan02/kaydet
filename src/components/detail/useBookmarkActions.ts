import { useRepositories } from '../../db/DatabaseProvider';
import type { Repositories } from '../../db/repositories';
import { useApp } from '../AppProvider';
import { attempt } from '../attempt';

export function useBookmarkActions() {
  const repositories = useRepositories();
  const { store } = useApp();

  return {
    repositories,
    run(task: (repositories: Repositories) => Promise<unknown>, failureMessage: string): void {
      attempt(async () => {
        await task(repositories);
        await store.getState().refresh();
      }, failureMessage);
    },
  };
}

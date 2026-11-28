import type { BookmarkWithRelations } from '../../types/bookmark';
import { TextField } from '../ui/TextField';
import { Section } from './Section';
import { useBookmarkActions } from './useBookmarkActions';
import { useDraft } from './useDraft';

export function NotesSection({ bookmark }: { bookmark: BookmarkWithRelations }) {
  const { run } = useBookmarkActions();
  const isSummary = bookmark.category === 'watch_read' || bookmark.category === 'education';

  const notes = useDraft(bookmark.notes, (value) =>
    run(
      (repositories) => repositories.bookmarks.update(bookmark.id, { notes: value }),
      'Not kaydedilemedi.',
    ),
  );
  const tags = useDraft(bookmark.tags.join(', '), (value) =>
    run(
      (repositories) => repositories.bookmarks.update(bookmark.id, { tags: value.split(',') }),
      'Etiketler kaydedilemedi.',
    ),
  );

  return (
    <Section title={isSummary ? 'Özet notum' : 'Notlarım'}>
      <TextField
        multiline
        accessibilityLabel={isSummary ? 'Kişisel özet notu' : 'Not'}
        placeholder={isSummary ? 'Aklında kalmasını istediklerini yaz.' : 'Bu kayıtla ilgili notun.'}
        {...notes}
      />
      <TextField label="Etiketler (virgülle ayır)" autoCapitalize="none" {...tags} />
    </Section>
  );
}

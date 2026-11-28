import { Navigation } from 'lucide-react-native';
import { Linking, Platform, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { buildMapLinks } from '../../services/maps/mapLinks';
import type { BookmarkWithRelations, PlaceDetails } from '../../types/bookmark';
import { nullableText } from '../../utils/text';
import { attempt } from '../attempt';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';
import { Section } from './Section';
import { useBookmarkActions } from './useBookmarkActions';
import { useDraft } from './useDraft';

const EMPTY_PLACE: PlaceDetails = {
  name: null,
  city: null,
  district: null,
  address: null,
  latitude: null,
  longitude: null,
};

type TextKey = 'name' | 'district' | 'city' | 'address';

export function PlaceSection({ bookmark }: { bookmark: BookmarkWithRelations }) {
  const { run } = useBookmarkActions();
  const place = bookmark.details.place ?? EMPTY_PLACE;

  const save = (key: TextKey, value: string) =>
    run(async (repositories) => {
      const current = await repositories.bookmarks.getById(bookmark.id);
      const stored = current?.details.place ?? EMPTY_PLACE;
      const next: PlaceDetails = { ...stored, [key]: nullableText(value) };
      // yer değiştiyse eski koordinat yanlış yere götürür
      if (next[key] !== stored[key]) {
        next.latitude = null;
        next.longitude = null;
      }
      await repositories.bookmarks.update(bookmark.id, { details: { place: next } });
    }, 'Mekân bilgisi kaydedilemedi.');

  const name = useDraft(place.name ?? '', (value) => save('name', value));
  const district = useDraft(place.district ?? '', (value) => save('district', value));
  const city = useDraft(place.city ?? '', (value) => save('city', value));
  const address = useDraft(place.address ?? '', (value) => save('address', value));

  const links = buildMapLinks(place, Platform.OS === 'ios' ? 'ios' : 'android');
  const openMap = () => {
    if (!links) {
      return;
    }
    attempt(
      () => Linking.openURL(links.primary).catch(() => Linking.openURL(links.fallback)),
      'Harita açılamadı.',
    );
  };

  return (
    <Section title="Mekân">
      <TextField label="Mekân adı" placeholder="ör. Çiya Sofrası" {...name} />
      <View className="flex-row gap-2">
        <View className="flex-1">
          <TextField label="İlçe" {...district} />
        </View>
        <View className="flex-1">
          <TextField label="Şehir" {...city} />
        </View>
      </View>
      <TextField label="Adres ya da konum notu" {...address} />
      <Button
        variant="primary"
        label="Haritada yol tarifi al"
        icon={Navigation}
        disabled={!links}
        onPress={openMap}
      />
      {links ? null : (
        <Text className="text-xs text-muted">Yol tarifi için en az mekân adını yaz.</Text>
      )}
    </Section>
  );
}

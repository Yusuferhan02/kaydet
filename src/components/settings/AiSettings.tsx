import { KeyRound, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';

import { Text } from '@/components/ui/Text';
import { showToast } from '../../store/toastStore';
import { useApp, useLibrary } from '../AppProvider';
import { attempt } from '../attempt';
import { Section } from '../detail/Section';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';
import { SwitchRow } from './SwitchRow';

const mask = (key: string) => `••••${key.slice(-4)}`;

export function AiSettings() {
  const { store, services } = useApp();
  const isEnabled = useLibrary((state) => state.settings.deepAnalysisEnabled);
  const [savedHint, setSavedHint] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    let active = true;
    services.apiKeys.get().then(
      (key) => {
        if (active && key) {
          setSavedHint(mask(key));
        }
      },
      () => showToast('Anahtar okunamadı.', 'error'),
    );
    return () => {
      active = false;
    };
  }, [services]);

  const setEnabled = (value: boolean) =>
    attempt(() => store.getState().updateSetting('deepAnalysisEnabled', value), 'Ayar kaydedilemedi.');

  const save = () => {
    const key = draft.trim();
    if (!key) {
      return;
    }
    attempt(async () => {
      await services.apiKeys.set(key);
      setSavedHint(mask(key));
      setDraft('');
      showToast('Anahtar bu cihazda şifreli saklandı.', 'success');
    }, 'Anahtar kaydedilemedi.');
  };

  const remove = () => {
    attempt(async () => {
      await services.apiKeys.clear();
      await store.getState().updateSetting('deepAnalysisEnabled', false);
      setSavedHint(null);
      showToast('Anahtar silindi.');
    }, 'Anahtar silinemedi.');
  };

  return (
    <Section title="Derin AI Analizi" aside="İsteğe bağlı">
      <Text className="text-[13px] leading-5 text-muted">
        Kendi Gemini API anahtarınla kategori ve malzemeler daha iyi çıkarılır. Açıkken, bilgileri
        alınan her kaydın (yeni, bekleyen ya da yeniden denenen) bağlantısı, başlığı, açıklaması ve
        paylaşılan metni Google’a gönderilir. Google’ın fiyat sayfasına
        göre ücretsiz katmandaki içerik, Google ürünlerini geliştirmek için kullanılır. Notların
        gönderilmez.
      </Text>
      {savedHint ? (
        <>
          <Text className="text-sm text-ink">Kayıtlı anahtar: {savedHint}</Text>
          <SwitchRow
            label="Derin analizi kullan"
            value={isEnabled}
            onChange={setEnabled}
          />
          <Button variant="danger" label="Anahtarı sil" icon={Trash2} onPress={remove} />
        </>
      ) : (
        <>
          <TextField
            label="Gemini API anahtarı"
            value={draft}
            onChangeText={setDraft}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            placeholder="Google AI Studio’dan aldığın anahtar"
          />
          <Button label="Anahtarı kaydet" icon={KeyRound} disabled={!draft.trim()} onPress={save} />
        </>
      )}
    </Section>
  );
}

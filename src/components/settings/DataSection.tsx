import { Download, RefreshCw, Sparkles, Upload } from 'lucide-react-native';
import { useRef, useState } from 'react';

import { Text } from '@/components/ui/Text';
import { useRepositories } from '../../db/DatabaseProvider';
import { BackupError } from '../../services/backup/backupFormat';
import { createBackup, restoreBackup } from '../../services/backup/backupService';
import { pickBackupFile, shareBackupFile } from '../../services/backup/deviceBackup';
import { showToast } from '../../store/toastStore';
import { useApp, useLibrary } from '../AppProvider';
import { Section } from '../detail/Section';
import { Button } from '../ui/Button';
import { haptics } from '../ui/haptics';

export function DataSection() {
  const repositories = useRepositories();
  const { store, services, syncNow } = useApp();
  const pending = useLibrary((state) => state.stats?.pendingSync ?? 0);
  const [isBusy, setBusy] = useState(false);
  const [report, setReport] = useState<string | null>(null);
  const lock = useRef(false);

  const runExclusive = (task: () => Promise<void>, failureMessage: string) => {
    if (lock.current) {
      return;
    }
    lock.current = true;
    setBusy(true);
    task()
      .catch((error: unknown) => {
        showToast(error instanceof BackupError ? error.message : failureMessage, 'error');
      })
      .finally(() => {
        lock.current = false;
        setBusy(false);
      });
  };

  const exportData = () =>
    runExclusive(async () => {
      const backup = await createBackup(repositories, new Date());
      await shareBackupFile(backup);
      setReport(`${backup.count} kayıt "${backup.fileName}" dosyasına yazıldı.`);
    }, 'Yedek oluşturulamadı.');

  const importData = () =>
    runExclusive(async () => {
      const source = await pickBackupFile();
      if (source === null) {
        return;
      }
      const summary = await restoreBackup(repositories, services.reminders, source);
      await store.getState().hydrate();
      haptics.success();
      setReport(
        [
          `${summary.added} kayıt eklendi`,
          summary.skipped > 0 ? `${summary.skipped} zaten vardı` : null,
          summary.invalid > 0 ? `${summary.invalid} girdi okunamadı` : null,
          summary.reminders > 0 ? `${summary.reminders} hatırlatma kuruldu` : null,
        ]
          .filter(Boolean)
          .join(', ') + '.',
      );
      void syncNow();
    }, 'Yedek geri yüklenemedi.');

  const addSamples = () =>
    runExclusive(async () => {
      await store.getState().addSamples();
      haptics.success();
      showToast('Örnek içerik eklendi.', 'success');
    }, 'Örnek içerik eklenemedi.');

  return (
    <Section title="Yedek ve veri">
      <Text className="text-[13px] leading-5 text-muted">
        Kayıtların yalnızca bu cihazda. Yedek dosyası API anahtarını içermez. Geri yükleme, var olan
        kayıtların üzerine yazmaz.
      </Text>
      <Button label="Yedeği dışa aktar (JSON)" icon={Upload} disabled={isBusy} onPress={exportData} />
      <Button label="Yedekten geri yükle" icon={Download} disabled={isBusy} onPress={importData} />
      <Button label="Örnek içerik ekle" icon={Sparkles} disabled={isBusy} onPress={addSamples} />
      {pending > 0 ? (
        <Button
          label={`Bekleyen ${pending} bağlantıyı eşitle`}
          icon={RefreshCw}
          disabled={isBusy}
          onPress={() => runExclusive(syncNow, 'Eşitlenemedi.')}
        />
      ) : null}
      {report ? (
        <Text accessibilityLiveRegion="polite" className="text-[13px] leading-5 text-ink">
          {report}
        </Text>
      ) : null}
    </Section>
  );
}

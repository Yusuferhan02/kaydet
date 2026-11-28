import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { BackupError, MAX_BACKUP_CHARACTERS } from './backupFormat';
import type { CreatedBackup } from './backupService';

export async function shareBackupFile({ fileName, json }: CreatedBackup): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new BackupError('Bu cihazda dosya paylaşımı kullanılamıyor.');
  }
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(json);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Kaydet yedeği',
  });
}

export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    // bazı dosya yöneticileri json'u farklı tipte gösteriyor
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
  });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) {
    return null;
  }
  if ((asset.size ?? 0) > MAX_BACKUP_CHARACTERS) {
    throw new BackupError('Dosya çok büyük (en fazla 10 MB).');
  }
  return new File(asset.uri).text();
}

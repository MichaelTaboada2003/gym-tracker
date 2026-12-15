/**
 * Guardar y abrir el archivo de copia en Android/iOS nativo.
 * La versión web está en `backupFile.web.ts`; Metro elige una u otra.
 */

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

export type SaveOutcome = 'shared' | 'downloaded' | 'cancelled';

/** Writes the JSON to a temp file and opens the share sheet so the user picks where it goes. */
export async function saveBackupFile(fileName: string, json: string): Promise<SaveOutcome> {
    const file = new File(Paths.cache, fileName);
    if (file.exists) file.delete();
    file.create();
    file.write(json);

    if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Este dispositivo no permite compartir archivos.');
    }
    await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle: 'Guardar copia de seguridad',
    });
    return 'shared';
}

/** Lets the user pick a backup file. Resolves its text, or null if they cancel. */
export async function pickBackupFile(): Promise<string | null> {
    // Any type: a JSON saved through Drive or WhatsApp often comes back as
    // octet-stream, and the content is validated afterwards anyway.
    const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    if (result.canceled || result.assets.length === 0) return null;
    return new File(result.assets[0].uri).text();
}
